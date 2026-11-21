import React, { useEffect, useRef, useState, type ComponentRef } from 'react';
import {
  Modal,
  View,
  Text,
  Image,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Dimensions,
  ActivityIndicator,
  Platform,
  Pressable,
  NativeScrollEvent,
  NativeSyntheticEvent,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { saveOrShareChatImage } from './chatMediaUtils';
import type { LightboxImage } from './ChatMediaBubble';

interface ChatImageLightboxModalProps {
  visible: boolean;
  images: LightboxImage[];
  initialIndex?: number;
  onClose: () => void;
}

export const ChatImageLightboxModal: React.FC<ChatImageLightboxModalProps> = ({
  visible,
  images,
  initialIndex = 0,
  onClose,
}) => {
  const { width: screenWidth, height: screenHeight } = Dimensions.get('window');
  const pagerRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const lastTapRef = useRef<number>(0);

  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [zoomedIndex, setZoomedIndex] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible && images.length > 0) {
      const clamped = Math.min(Math.max(0, initialIndex), images.length - 1);
      setCurrentIndex(clamped);
      setZoomedIndex(null);
      setTimeout(() => {
        pagerRef.current?.scrollTo({ x: clamped * screenWidth, animated: false });
      }, 30);
    }
  }, [visible, initialIndex, images.length, screenWidth]);

  if (!visible || images.length === 0) return null;

  const current = images[currentIndex] || images[0];

  const handleMomentumEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const idx = Math.round(e.nativeEvent.contentOffset.x / Math.max(1, screenWidth));
    setCurrentIndex(idx);
    setZoomedIndex(null);
  };

  const handleTapImage = (idx: number) => {
    const now = Date.now();
    if (now - lastTapRef.current < 280) {
      setZoomedIndex((prev) => (prev === idx ? null : idx));
    }
    lastTapRef.current = now;
  };

  const handleShareSave = async () => {
    if (!current?.url || saving) return;
    setSaving(true);
    try {
      await saveOrShareChatImage(current.url, current.fileName);
    } catch (err) {
      console.error('Error saving/sharing image:', err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} animationType="fade" onRequestClose={onClose}>
      <View style={styles.root}>
        {/* Top Translucent Header */}
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.iconButton}
            onPress={onClose}
            activeOpacity={0.7}
          >
            <Ionicons name="close" size={24} color="#ffffff" />
          </TouchableOpacity>

          <View style={styles.headerCenter}>
            <Text style={styles.counterText}>
              {currentIndex + 1} / {images.length}
            </Text>
            <Text style={styles.fileNameText} numberOfLines={1}>
              {current.fileName}
            </Text>
          </View>

          <TouchableOpacity
            style={styles.iconButton}
            onPress={handleShareSave}
            disabled={saving}
            activeOpacity={0.7}
          >
            {saving ? (
              <ActivityIndicator size="small" color="#ffffff" />
            ) : (
              <Ionicons name="share-outline" size={22} color="#ffffff" />
            )}
          </TouchableOpacity>
        </View>

        {/* Horizontal Swipe Pager */}
        <ScrollView
          ref={pagerRef}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={handleMomentumEnd}
          scrollEnabled={zoomedIndex === null}
          style={styles.pager}
        >
          {images.map((item, idx) => {
            const isDoubleTapped = zoomedIndex === idx;
            return (
              <ScrollView
                key={`${item.url}-${idx}`}
                style={{ width: screenWidth, height: screenHeight }}
                contentContainerStyle={styles.zoomContent}
                maximumZoomScale={4}
                minimumZoomScale={1}
                showsHorizontalScrollIndicator={false}
                showsVerticalScrollIndicator={false}
                centerContent
              >
                <Pressable onPress={() => handleTapImage(idx)}>
                  <Image
                    source={{ uri: item.url }}
                    style={[
                      {
                        width: screenWidth,
                        height: screenHeight * 0.74,
                      },
                      isDoubleTapped && { transform: [{ scale: 1.85 }] },
                    ]}
                    resizeMode="contain"
                  />
                </Pressable>
              </ScrollView>
            );
          })}
        </ScrollView>

        {/* Bottom Caption Overlay */}
        {Boolean(current.caption) && (
          <View style={styles.captionBar}>
            <Text style={styles.captionText}>{current.caption}</Text>
          </View>
        )}
      </View>
    </Modal>
  );
};

export default ChatImageLightboxModal;

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#000000',
  },
  header: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: Platform.OS === 'ios' ? 54 : 24,
    paddingBottom: 12,
    paddingHorizontal: 16,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
  },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  counterText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '700',
  },
  fileNameText: {
    color: 'rgba(255, 255, 255, 0.7)',
    fontSize: 11,
    marginTop: 1,
  },
  pager: {
    flex: 1,
  },
  zoomContent: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  captionBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: Platform.OS === 'ios' ? 36 : 20,
  },
  captionText: {
    color: '#ffffff',
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
});
