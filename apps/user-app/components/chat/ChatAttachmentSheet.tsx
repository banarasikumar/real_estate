import React, { useEffect } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Pressable,
  Platform,
} from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { BlurView } from 'expo-blur';
import { Ionicons } from '@expo/vector-icons';
import { SPRINGS } from '../../theme/tokens';
import { triggerSelectionHaptic } from '../../utils/haptics';

export interface ChatAttachmentSheetProps {
  visible: boolean;
  onClose: () => void;
  onPickCamera: () => void;
  onPickLibrary: () => void;
  onPickDocument: () => void;
  accentColor?: string;
  bottomOffset?: number;
}

export const ChatAttachmentSheet: React.FC<ChatAttachmentSheetProps> = ({
  visible,
  onClose,
  onPickCamera,
  onPickLibrary,
  onPickDocument,
  accentColor = '#e11d48',
  bottomOffset = 104,
}) => {
  const opacity = useSharedValue(0);
  const translateY = useSharedValue(16);
  const scale = useSharedValue(0.94);

  useEffect(() => {
    if (visible) {
      opacity.value = withTiming(1, { duration: 150 });
      translateY.value = withSpring(0, SPRINGS.snappy);
      scale.value = withSpring(1, SPRINGS.snappy);
    } else {
      opacity.value = 0;
      translateY.value = 16;
      scale.value = 0.94;
    }

    return () => {
      cancelAnimation(opacity);
      cancelAnimation(translateY);
      cancelAnimation(scale);
    };
  }, [visible, opacity, translateY, scale]);

  const trayAnimatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }, { scale: scale.value }],
  }));

  const handleSelect = (action: () => void) => {
    triggerSelectionHaptic();
    onClose();
    action();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      statusBarTranslucent={true}
      navigationBarTranslucent={true}
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Animated.View
          style={[
            styles.trayAnchor,
            { bottom: bottomOffset },
            trayAnimatedStyle,
          ]}
        >
          <Pressable style={styles.card} onPress={(e) => e.stopPropagation()}>
            {Platform.OS === 'ios' && (
              <BlurView
                intensity={88}
                tint="systemChromeMaterialLight"
                style={StyleSheet.absoluteFill}
                pointerEvents="none"
              />
            )}
            <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.glassVeil]} />

            <View style={styles.tilesRow}>
              <TouchableOpacity
                style={styles.tile}
                activeOpacity={0.75}
                onPress={() => handleSelect(onPickCamera)}
                accessibilityRole="button"
                accessibilityLabel="Camera"
              >
                <View style={[styles.iconCircle, styles.cameraCircle]}>
                  <Ionicons name="camera" size={23} color={accentColor} />
                </View>
                <Text style={styles.tileLabel}>Camera</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.tile}
                activeOpacity={0.75}
                onPress={() => handleSelect(onPickLibrary)}
                accessibilityRole="button"
                accessibilityLabel="Photos"
              >
                <View style={[styles.iconCircle, styles.photosCircle]}>
                  <Ionicons name="images" size={23} color="#059669" />
                </View>
                <Text style={styles.tileLabel}>Photos</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.tile}
                activeOpacity={0.75}
                onPress={() => handleSelect(onPickDocument)}
                accessibilityRole="button"
                accessibilityLabel="Document"
              >
                <View style={[styles.iconCircle, styles.documentCircle]}>
                  <Ionicons name="document-text" size={23} color="#2563eb" />
                </View>
                <Text style={styles.tileLabel}>Document</Text>
              </TouchableOpacity>
            </View>
          </Pressable>
        </Animated.View>
      </Pressable>
    </Modal>
  );
};

export default ChatAttachmentSheet;

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.16)',
  },
  trayAnchor: {
    position: 'absolute',
    left: 14,
    right: 14,
    alignItems: 'center',
  },
  card: {
    width: '100%',
    maxWidth: 420,
    borderRadius: 26,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor:
      Platform.OS === 'ios' ? 'rgba(255, 255, 255, 0.85)' : 'rgba(15, 23, 42, 0.08)',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.14,
    shadowRadius: 24,
    elevation: 12,
  },
  glassVeil: {
    backgroundColor:
      Platform.OS === 'ios' ? 'rgba(255, 255, 255, 0.72)' : 'rgba(255, 255, 255, 0.97)',
  },
  tilesRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 10,
  },
  tile: {
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 82,
    gap: 7,
  },
  iconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cameraCircle: {
    backgroundColor: '#fff1f2',
  },
  photosCircle: {
    backgroundColor: '#ecfdf5',
  },
  documentCircle: {
    backgroundColor: '#eff6ff',
  },
  tileLabel: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#0f172a',
    letterSpacing: -0.1,
  },
});
