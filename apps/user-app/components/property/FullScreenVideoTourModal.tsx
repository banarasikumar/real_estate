import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  StatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '../../theme/ThemeProvider';
import type { VideoTourItem } from '../../types/propertyDetails';
import { triggerSelectionHaptic } from '../../utils/haptics';

export interface FullScreenVideoTourModalProps {
  visible: boolean;
  onClose: () => void;
  videos: VideoTourItem[];
  propertyTitle: string;
  onScheduleTour?: () => void;
}

export const FullScreenVideoTourModal = React.memo<FullScreenVideoTourModalProps>(
  ({ visible, onClose, videos, propertyTitle, onScheduleTour }) => {
    const { colors } = useAppTheme();
    const insets = useSafeAreaInsets();
    const [activeIdx, setActiveIdx] = useState(0);

    const activeVideo = videos[activeIdx] || videos[0];

    const playerHtml = useMemo(() => {
      if (!activeVideo?.url) return '';
      return `<!DOCTYPE html>
<html>
<head>
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0" />
<style>
  html, body {
    margin: 0; padding: 0; width: 100%; height: 100%;
    background: #0c0b0a; display: flex; align-items: center; justify-content: center;
    overflow: hidden;
  }
  video {
    width: 100%; height: 100%; max-height: 100vh; object-fit: contain;
    background: #0c0b0a;
  }
</style>
</head>
<body>
  <video
    src=${JSON.stringify(activeVideo.url)}
    poster=${JSON.stringify(activeVideo.thumbnailUrl || '')}
    controls
    autoplay
    playsinline
    webkit-playsinline
  ></video>
</body>
</html>`;
    }, [activeVideo?.url, activeVideo?.thumbnailUrl]);

    if (!activeVideo) return null;

    return (
      <Modal
        visible={visible}
        animationType="fade"
        statusBarTranslucent
        onRequestClose={onClose}
      >
        <View style={styles.root}>
          <StatusBar barStyle="light-content" />

          {/* Header */}
          <View style={[styles.header, { paddingTop: Math.max(insets.top, 14) + 6 }]}>
            <TouchableOpacity
              onPress={onClose}
              style={styles.closeBtn}
              activeOpacity={0.8}
              accessibilityLabel="Close video walkthrough"
            >
              <Ionicons name="close" size={22} color="#FFFFFF" />
            </TouchableOpacity>
            <View style={styles.headerMeta}>
              <Text style={styles.headerTitle} numberOfLines={1}>
                {activeVideo.title}
              </Text>
              <Text style={styles.headerSub} numberOfLines={1}>
                {propertyTitle} · {activeVideo.durationSec}s walkthrough
              </Text>
            </View>
          </View>

          {/* Video Player */}
          <View style={styles.playerWrap}>
            <WebView<{}>
              key={activeVideo.id}
              originWhitelist={['*']}
              source={{ html: playerHtml }}
              javaScriptEnabled
              allowsInlineMediaPlayback
              allowsFullscreenVideo
              mediaPlaybackRequiresUserAction={false}
              style={styles.webView}
            />
          </View>

          {/* Clip Switcher + Schedule Tour Action */}
          <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 14) + 6 }]}>
            {videos.length > 1 && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.clipsRow}
              >
                {videos.map((v, idx) => {
                  const selected = idx === activeIdx;
                  return (
                    <TouchableOpacity
                      key={v.id}
                      onPress={() => {
                        triggerSelectionHaptic();
                        setActiveIdx(idx);
                      }}
                      style={[
                        styles.clipPill,
                        {
                          backgroundColor: selected
                            ? colors.brandPrimary
                            : 'rgba(255,255,255,0.12)',
                        },
                      ]}
                    >
                      <Ionicons name="play" size={12} color="#FFFFFF" />
                      <Text style={styles.clipPillText}>
                        {v.roomCategory || `Clip ${idx + 1}`}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            )}

            {onScheduleTour && (
              <TouchableOpacity
                activeOpacity={0.86}
                onPress={() => {
                  triggerSelectionHaptic();
                  onClose();
                  onScheduleTour();
                }}
                style={[styles.tourBtn, { backgroundColor: colors.brandPrimary }]}
              >
                <Ionicons name="calendar-outline" size={17} color={colors.brandForeground} />
                <Text style={[styles.tourBtnText, { color: colors.brandForeground }]}>
                  Book Live Visit for This Residence
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </Modal>
    );
  }
);

FullScreenVideoTourModal.displayName = 'FullScreenVideoTourModal';

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#0C0B0A',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 12,
    gap: 12,
  },
  closeBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerMeta: {
    flex: 1,
  },
  headerTitle: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  headerSub: {
    color: 'rgba(255,255,255,0.72)',
    fontSize: 12,
    marginTop: 1,
  },
  playerWrap: {
    flex: 1,
  },
  webView: {
    flex: 1,
    backgroundColor: '#0C0B0A',
  },
  footer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    gap: 10,
  },
  clipsRow: {
    gap: 8,
  },
  clipPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  clipPillText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  tourBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 46,
    borderRadius: 14,
  },
  tourBtnText: {
    fontSize: 14,
    fontWeight: '800',
  },
});
