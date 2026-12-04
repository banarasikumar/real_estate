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
}

export const ChatTemplatesSheet: React.FC<ChatTemplatesSheetProps> = ({
  visible,
  templates,
  onClose,
  onSelectTemplate,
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

            {/* Compact Header Row */}
            <View style={styles.headerRow}>
              <View style={styles.headerTitleGroup}>
                <Ionicons name="sparkles" size={14} color={COLORS.brandRose} />
                <Text style={styles.headerTitle}>Quick Templates</Text>
              </View>
              <Text style={styles.headerCaption}>Tap to autofill</Text>
            </View>

            <View style={styles.headerDivider} />

            {/* Scrollable Templates List */}
            <ScrollView
              style={styles.listScroll}
              contentContainerStyle={styles.listContent}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              {templates.map((item, idx) => (
                <React.Fragment key={item.id}>
                  <TouchableOpacity
                    style={styles.templateRow}
                    activeOpacity={0.72}
                    onPress={() => {
                      triggerSelectionHaptic();
                      onSelectTemplate(item);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`Autofill ${item.label} template`}
                  >
                    <View style={[styles.iconBadge, { backgroundColor: item.accentBg }]}>
                      <Ionicons name={item.icon} size={17} color={item.accentColor} />
                    </View>

                    <View style={styles.textCol}>
                      <Text style={styles.itemLabel} numberOfLines={1}>
                        {item.label}
                      </Text>
                      <Text style={styles.itemPreview} numberOfLines={1}>
                        {item.message}
                      </Text>
                    </View>

                    <Ionicons
                      name="return-down-back-outline"
                      size={15}
                      color="#94a3b8"
                      style={{ marginLeft: 8 }}
                    />
                  </TouchableOpacity>
                  {idx < templates.length - 1 && <View style={styles.rowDivider} />}
                </React.Fragment>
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
    maxWidth: 440,
    borderRadius: 26,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor:
      Platform.OS === 'ios' ? 'rgba(255, 255, 255, 0.88)' : 'rgba(15, 23, 42, 0.08)',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.14,
    shadowRadius: 24,
    elevation: 12,
  },
  glassVeil: {
    backgroundColor:
      Platform.OS === 'ios' ? 'rgba(255, 255, 255, 0.78)' : 'rgba(255, 255, 255, 0.97)',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 13,
    paddingBottom: 10,
  },
  headerTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  headerTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0f172a',
    letterSpacing: -0.1,
  },
  headerCaption: {
    fontSize: 11,
    fontWeight: '500',
    color: '#94a3b8',
  },
  headerDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(15, 23, 42, 0.08)',
  },
  listScroll: {
    maxHeight: 320,
  },
  listContent: {
    paddingVertical: 4,
  },
  templateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  iconBadge: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 11,
  },
  textCol: {
    flex: 1,
  },
  itemLabel: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#0f172a',
  },
  itemPreview: {
    fontSize: 12,
    fontWeight: '400',
    color: '#64748b',
    marginTop: 1,
  },
  rowDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(15, 23, 42, 0.06)',
    marginLeft: 59,
    marginRight: 14,
  },
});
