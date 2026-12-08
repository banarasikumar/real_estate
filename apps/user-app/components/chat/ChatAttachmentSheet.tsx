import React, { useEffect } from 'react';
import {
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
import { COLORS, SPRINGS } from '../../theme/tokens';
import { triggerSelectionHaptic } from '../../utils/haptics';

export interface ChatAttachmentSheetProps {
  visible: boolean;
  onClose: () => void;
  onPickCamera: () => void;
  onPickLibrary: () => void;
  onPickDocument: () => void;
  accentColor?: string;
  isDark?: boolean;
}

export const ChatAttachmentSheet: React.FC<ChatAttachmentSheetProps> = ({
  visible,
  onClose,
  onPickCamera,
  onPickLibrary,
  onPickDocument,
  accentColor = COLORS.brandRose,
  isDark = false,
}) => {
  const opacity = useSharedValue(0);
  const translateY = useSharedValue(12);
  const scale = useSharedValue(0.96);

  useEffect(() => {
    if (visible) {
      opacity.value = withTiming(1, { duration: 140 });
      translateY.value = withSpring(0, SPRINGS.snappy);
      scale.value = withSpring(1, SPRINGS.snappy);
    } else {
      opacity.value = 0;
      translateY.value = 12;
      scale.value = 0.96;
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

  if (!visible) return null;

  const handleSelect = (action: () => void) => {
    triggerSelectionHaptic();
    onClose();
    action();
  };

  return (
    <Animated.View pointerEvents="box-none" style={[styles.anchorWrap, trayAnimatedStyle]}>
      <Pressable
        style={[styles.card, isDark ? styles.cardDark : styles.cardLight]}
        onPress={(e) => e.stopPropagation()}
      >
        {Platform.OS === 'ios' && (
          <BlurView
            intensity={88}
            tint={isDark ? 'dark' : 'systemChromeMaterialLight'}
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
          />
        )}
        <View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            {
              backgroundColor: isDark
                ? Platform.OS === 'ios'
                  ? 'rgba(30, 41, 59, 0.86)'
                  : '#1e293b'
                : Platform.OS === 'ios'
                  ? 'rgba(255, 255, 255, 0.86)'
                  : '#ffffff',
            },
          ]}
        />

        <View style={styles.tilesRow}>
          <TouchableOpacity
            style={[
              styles.editorialTile,
              isDark ? styles.editorialTileDark : styles.editorialTileLight,
            ]}
            activeOpacity={0.74}
            onPress={() => handleSelect(onPickCamera)}
            accessibilityRole="button"
            accessibilityLabel="Camera"
          >
            <View
              style={[
                styles.iconWell,
                {
                  backgroundColor: isDark ? 'rgba(244, 63, 104, 0.18)' : '#FFF0F3',
                },
              ]}
            >
              <Ionicons name="camera" size={20} color={isDark ? '#F43F68' : '#D61F4C'} />
            </View>
            <Text
              style={[
                styles.tileLabel,
                { color: isDark ? '#FDF9FA' : COLORS.inkPrimary },
              ]}
            >
              Camera
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.editorialTile,
              isDark ? styles.editorialTileDark : styles.editorialTileLight,
            ]}
            activeOpacity={0.74}
            onPress={() => handleSelect(onPickLibrary)}
            accessibilityRole="button"
            accessibilityLabel="Photos"
          >
            <View
              style={[
                styles.iconWell,
                {
                  backgroundColor: isDark ? 'rgba(244, 63, 104, 0.18)' : '#FFF0F3',
                },
              ]}
            >
              <Ionicons name="images" size={20} color={isDark ? '#F43F68' : '#D61F4C'} />
            </View>
            <Text
              style={[
                styles.tileLabel,
                { color: isDark ? '#FDF9FA' : COLORS.inkPrimary },
              ]}
            >
              Photos
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.editorialTile,
              isDark ? styles.editorialTileDark : styles.editorialTileLight,
            ]}
            activeOpacity={0.74}
            onPress={() => handleSelect(onPickDocument)}
            accessibilityRole="button"
            accessibilityLabel="Document"
          >
            <View
              style={[
                styles.iconWell,
                {
                  backgroundColor: isDark ? 'rgba(224, 176, 106, 0.18)' : '#FBF4E8',
                },
              ]}
            >
              <Ionicons name="document-text" size={20} color={isDark ? '#E0B06A' : '#B5813C'} />
            </View>
            <Text
              style={[
                styles.tileLabel,
                { color: isDark ? '#FDF9FA' : COLORS.inkPrimary },
              ]}
            >
              Document
            </Text>
          </TouchableOpacity>
        </View>
      </Pressable>
    </Animated.View>
  );
};

export default ChatAttachmentSheet;

const styles = StyleSheet.create({
  anchorWrap: {
    paddingHorizontal: 14,
    marginBottom: 10,
    alignItems: 'center',
  },
  card: {
    width: '100%',
    maxWidth: 460,
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 1,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.14,
    shadowRadius: 22,
    elevation: 12,
  },
  cardLight: {
    borderColor:
      Platform.OS === 'ios' ? 'rgba(255, 255, 255, 0.90)' : 'rgba(15, 23, 42, 0.08)',
  },
  cardDark: {
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  tilesRow: {
    flexDirection: 'row',
    gap: 8,
    padding: 10,
  },
  editorialTile: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1,
    paddingVertical: 14,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  editorialTileLight: {
    backgroundColor: '#FAF9F7',
    borderColor: 'rgba(15, 23, 42, 0.06)',
  },
  editorialTileDark: {
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderColor: 'rgba(255, 255, 255, 0.10)',
  },
  iconWell: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileLabel: {
    fontSize: 12.5,
    fontWeight: '600',
    letterSpacing: -0.1,
  },
});
