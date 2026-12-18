import React, { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Platform,
  NativeScrollEvent,
  NativeSyntheticEvent,
  useWindowDimensions,
} from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { TIMINGS } from '../../theme/tokens';
import { IOSZoomableImage } from '../ui/IOSZoomableImage';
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
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const pagerRef = useRef<ComponentRef<typeof ScrollView>>(null);

  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [isZoomed, setIsZoomed] = useState(false);
  const [chromeVisible, setChromeVisible] = useState(true);
  const [saving, setSaving] = useState(false);

  const dismissY = useSharedValue(0);
  const chromeOpacity = useSharedValue(1);

  useEffect(() => {
    if (visible && images.length > 0) {
      const clamped = Math.min(Math.max(0, initialIndex), images.length - 1);
      dismissY.value = 0;
      chromeOpacity.value = 1;
      setCurrentIndex(clamped);
      setIsZoomed(false);
      setChromeVisible(true);
      setTimeout(() => {
        pagerRef.current?.scrollTo({ x: clamped * screenWidth, animated: false });
      }, 30);
    }
  }, [visible, initialIndex, images.length, screenWidth, dismissY, chromeOpacity]);

  useEffect(() => {
    chromeOpacity.value = withTiming(chromeVisible ? 1 : 0, {
      duration: TIMINGS.chromeFade,
      easing: Easing.out(Easing.cubic),
    });
  }, [chromeVisible, chromeOpacity]);

  const handleClose = useCallback(() => {
    dismissY.value = 0;
    setIsZoomed(false);
    setChromeVisible(true);
    onClose();
  }, [dismissY, onClose]);

  const handleZoomChange = useCallback((zoomed: boolean) => {
    setIsZoomed(zoomed);
    setChromeVisible(!zoomed);
  }, []);

  const handleToggleChrome = useCallback(() => {
    setChromeVisible((prev) => !prev);
  }, []);

  const animatedModalContainerStyle = useAnimatedStyle(() => {
    const dy = dismissY.value;
    const modalScale = interpolate(dy, [0, 320], [1.0, 0.86], Extrapolation.CLAMP);
    const modalOpacity = interpolate(dy, [0, 320], [1.0, 0.35], Extrapolation.CLAMP);
    return {
      transform: [{ translateY: dy }, { scale: modalScale }],
      opacity: modalOpacity,
    };
  });

  const animatedChromeStyle = useAnimatedStyle(() => ({
    opacity: chromeOpacity.value,
  }));

  if (!visible || images.length === 0) return null;

  const current = images[currentIndex] || images[0];

  const handleMomentumEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const idx = Math.round(e.nativeEvent.contentOffset.x / Math.max(1, screenWidth));
    if (idx !== currentIndex) {
      setCurrentIndex(idx);
      setIsZoomed(false);
    }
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
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={handleClose}
    >
      <GestureHandlerRootView style={styles.gestureRoot}>
        <Animated.View style={[styles.root, animatedModalContainerStyle]}>
          <ScrollView
            ref={pagerRef}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={handleMomentumEnd}
            scrollEnabled={!isZoomed}
            style={styles.pager}
          >
            {images.map((item, idx) => (
              <IOSZoomableImage
                key={`${item.url}-${idx}`}
                uri={item.url}
                width={screenWidth}
                height={screenHeight}
                isActive={idx === currentIndex}
                isZoomed={isZoomed}
                onZoomChange={handleZoomChange}
                onSingleTap={handleToggleChrome}
                onDismiss={handleClose}
                dismissY={dismissY}
              />
            ))}
          </ScrollView>

          <Animated.View
            pointerEvents={chromeVisible ? 'box-none' : 'none'}
            style={[styles.header, animatedChromeStyle]}
          >
            <TouchableOpacity
              style={styles.iconButton}
              onPress={handleClose}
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
          </Animated.View>

          {Boolean(current.caption) && (
            <Animated.View
              pointerEvents={chromeVisible ? 'box-none' : 'none'}
              style={[styles.captionBar, animatedChromeStyle]}
            >
              <Text style={styles.captionText}>{current.caption}</Text>
            </Animated.View>
          )}
        </Animated.View>
      </GestureHandlerRootView>
    </Modal>
  );
};

export default ChatImageLightboxModal;

const styles = StyleSheet.create({
  gestureRoot: {
    flex: 1,
    backgroundColor: '#000000',
  },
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
  captionBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    zIndex: 20,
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
