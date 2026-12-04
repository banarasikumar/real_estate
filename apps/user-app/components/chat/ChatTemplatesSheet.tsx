import React, { useEffect } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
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
import type { ChatTemplateItem } from './chatTemplates';

export interface ChatTemplatesSheetProps {
  visible: boolean;
  templates: ChatTemplateItem[];
  onClose: () => void;
  onSelectTemplate: (template: ChatTemplateItem) => void;
  bottomOffset?: number;
  isDark?: boolean;
}

export const ChatTemplatesSheet: React.FC<ChatTemplatesSheetProps> = ({
  visible,
  templates,
  onClose,
  onSelectTemplate,
  bottomOffset = 104,
  isDark = false,
}) => {
  const opacity = useSharedValue(0);
  const translateY = useSharedValue(18);
  const scale = useSharedValue(0.95);

  useEffect(() => {
    if (visible) {
      opacity.value = withTiming(1, { duration: 150 });
      translateY.value = withSpring(0, SPRINGS.snappy);
      scale.value = withSpring(1, SPRINGS.snappy);
    } else {
      opacity.value = 0;
      translateY.value = 18;
      scale.value = 0.95;
    }

    return () => {
      cancelAnimation(opacity);
      cancelAnimation(translateY);
      cancelAnimation(scale);
    };
  }, [visible, opacity, translateY, scale]);

  const cardAnimatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }, { scale: scale.value }],
  }));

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
            cardAnimatedStyle,
          ]}
        >
          <Pressable
            style={[
              styles.sheetCard,
              isDark ? styles.sheetCardDark : styles.sheetCardLight,
            ]}
            onPress={(e) => e.stopPropagation()}
          >
            {Platform.OS === 'ios' && (
              <BlurView
                intensity={90}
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
                      ? 'rgba(255, 255, 255, 0.88)'
                      : '#ffffff',
                },
              ]}
            />

            {/* Header Row */}
            <View style={styles.headerRow}>
              <View style={styles.headerTextCol}>
                <Text
                  style={[
                    styles.headerTitle,
                    { color: isDark ? '#f8fafc' : COLORS.inkPrimary },
                  ]}
                >
                  Quick Replies
                </Text>
                <Text
                  style={[
                    styles.headerCaption,
                    { color: isDark ? '#94a3b8' : COLORS.inkMuted },
                  ]}
                >
                  Tap any message to autofill
                </Text>
              </View>

              <TouchableOpacity
                style={[
                  styles.closeBtn,
                  isDark && styles.closeBtnDark,
                ]}
                activeOpacity={0.75}
                onPress={() => {
                  triggerSelectionHaptic();
                  onClose();
                }}
                accessibilityRole="button"
                accessibilityLabel="Close quick replies"
              >
                <Ionicons
                  name="close"
                  size={16}
                  color={isDark ? '#e2e8f0' : COLORS.inkSecondary}
                />
              </TouchableOpacity>
            </View>

            <View
              style={[
                styles.headerDivider,
                isDark && { backgroundColor: 'rgba(255, 255, 255, 0.08)' },
              ]}
            />

            {/* Airbnb Editorial Full-Text Seeker Message Cards */}
            <ScrollView
              style={styles.listScroll}
              contentContainerStyle={styles.listContent}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              {templates.map((item) => (
                <TouchableOpacity
                  key={item.id}
                  style={[
                    styles.editorialCard,
                    isDark ? styles.editorialCardDark : styles.editorialCardLight,
                  ]}
                  activeOpacity={0.74}
                  onPress={() => {
                    triggerSelectionHaptic();
                    onSelectTemplate(item);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`Autofill ${item.label}`}
                >
                  <View style={styles.cardTopRow}>
                    <Text
                      style={[
                        styles.categoryEyebrow,
                        { color: isDark ? '#fb7185' : COLORS.brandRose },
                      ]}
                    >
                      {item.category}
                    </Text>
                    <Ionicons
                      name="add-circle-outline"
                      size={15}
                      color={isDark ? '#94a3b8' : COLORS.inkSubtle}
                    />
                  </View>

                  <Text
                    style={[
                      styles.messageBody,
                      { color: isDark ? '#f1f5f9' : COLORS.inkPrimary },
                    ]}
                  >
                    {item.message}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </Pressable>
        </Animated.View>
      </Pressable>
    </Modal>
  );
};

export default ChatTemplatesSheet;

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.24)',
  },
  trayAnchor: {
    position: 'absolute',
    left: 14,
    right: 14,
    alignItems: 'center',
  },
  sheetCard: {
    width: '100%',
    maxWidth: 460,
    borderRadius: 26,
    overflow: 'hidden',
    borderWidth: 1,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.16,
    shadowRadius: 26,
    elevation: 14,
  },
  sheetCardLight: {
    borderColor:
      Platform.OS === 'ios' ? 'rgba(255, 255, 255, 0.90)' : 'rgba(15, 23, 42, 0.08)',
  },
  sheetCardDark: {
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingTop: 15,
    paddingBottom: 12,
  },
  headerTextCol: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    letterSpacing: -0.25,
  },
  headerCaption: {
    fontSize: 11.5,
    fontWeight: '500',
    marginTop: 1,
  },
  closeBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(15, 23, 42, 0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtnDark: {
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
  },
  headerDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(15, 23, 42, 0.08)',
  },
  listScroll: {
    maxHeight: 370,
  },
  listContent: {
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 16,
    gap: 9,
  },
  editorialCard: {
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  editorialCardLight: {
    backgroundColor: '#FAF9F7',
    borderColor: 'rgba(15, 23, 42, 0.06)',
  },
  editorialCardDark: {
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderColor: 'rgba(255, 255, 255, 0.10)',
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 5,
  },
  categoryEyebrow: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.7,
    textTransform: 'uppercase',
  },
  messageBody: {
    fontSize: 13.5,
    lineHeight: 19.5,
    fontWeight: '500',
  },
});
