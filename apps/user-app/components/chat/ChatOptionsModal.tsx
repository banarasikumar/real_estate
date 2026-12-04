import React, { useEffect, useState } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  TextInput,
  Pressable,
  StyleSheet,
  Platform,
  ScrollView,
} from 'react-native';
import { BlurView } from 'expo-blur';
import { Ionicons } from '@expo/vector-icons';
import { CHAT_THEME_LIST, type ChatThemeId } from './ChatWallpaper';
import { COLORS, RADII } from '../../theme/tokens';
import { triggerSelectionHaptic } from '../../utils/haptics';

const REPORT_REASONS = [
  'Suspected Fraud / Advance Payment Scam',
  'Fake or Misleading Listing',
  'Abusive or Harassing Behavior',
  'Spam or Unwanted Solicitation',
  'Other',
] as const;

export interface ChatOptionsModalProps {
  visible: boolean;
  onClose: () => void;
  otherName: string;
  hasProperty: boolean;
  activeThemeId: ChatThemeId;
  onSelectTheme: (themeId: ChatThemeId) => void;
  onViewProperty: () => void;
  onSubmitReport: (reason: string, note: string) => void;
  onBlockUser: () => void;
  onDeleteChat: () => void;
}

export const ChatOptionsModal: React.FC<ChatOptionsModalProps> = ({
  visible,
  onClose,
  otherName,
  hasProperty,
  activeThemeId,
  onSelectTheme,
  onViewProperty,
  onSubmitReport,
  onBlockUser,
  onDeleteChat,
}) => {
  const [view, setView] = useState<'menu' | 'report'>('menu');
  const [selectedReason, setSelectedReason] = useState<string>(REPORT_REASONS[0]);
  const [reportNote, setReportNote] = useState('');

  useEffect(() => {
    if (!visible) {
      setView('menu');
      setSelectedReason(REPORT_REASONS[0]);
      setReportNote('');
    }
  }, [visible]);

  const handleClose = () => {
    setView('menu');
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent={true}
      navigationBarTranslucent={true}
      onRequestClose={handleClose}
    >
      <Pressable style={styles.backdrop} onPress={handleClose}>
        <Pressable style={styles.sheetCard} onPress={(e) => e.stopPropagation()}>
          {Platform.OS === 'ios' && (
            <BlurView
              intensity={90}
              tint="systemChromeMaterialLight"
              style={StyleSheet.absoluteFill}
              pointerEvents="none"
            />
          )}
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.glassVeil]} />

          {view === 'menu' ? (
            <View style={styles.cardBody}>
              <View style={styles.handleBar} />

              {/* Theme Swatches */}
              <Text style={styles.sectionOverline}>Chat Appearance</Text>
              <View style={styles.swatchesRow}>
                {CHAT_THEME_LIST.map((item) => {
                  const isActive = item.id === activeThemeId;
                  return (
                    <TouchableOpacity
                      key={item.id}
                      activeOpacity={0.78}
                      style={[styles.swatchItem, isActive && styles.swatchItemActive]}
                      onPress={() => {
                        triggerSelectionHaptic();
                        onSelectTheme(item.id);
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={`${item.name} chat theme`}
                    >
                      <View
                        style={[
                          styles.swatchCircle,
                          { backgroundColor: item.swatchBg },
                          isActive && styles.swatchCircleActive,
                        ]}
                      >
                        <View
                          style={[
                            styles.swatchAccentDot,
                            { backgroundColor: item.swatchAccent },
                          ]}
                        />
                        {isActive && (
                          <View style={styles.swatchCheckBadge}>
                            <Ionicons name="checkmark" size={10} color="#ffffff" />
                          </View>
                        )}
                      </View>
                      <Text
                        style={[styles.swatchLabel, isActive && styles.swatchLabelActive]}
                        numberOfLines={1}
                      >
                        {item.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <View style={styles.divider} />

              {/* Action List */}
              {hasProperty && (
                <>
                  <TouchableOpacity
                    style={styles.actionRow}
                    activeOpacity={0.75}
                    onPress={() => {
                      triggerSelectionHaptic();
                      handleClose();
                      onViewProperty();
                    }}
                  >
                    <View style={[styles.actionIcon, { backgroundColor: '#fff1f2' }]}>
                      <Ionicons name="home-outline" size={18} color={COLORS.brandRose} />
                    </View>
                    <Text style={styles.actionText}>View Property Details</Text>
                    <Ionicons name="chevron-forward" size={16} color={COLORS.inkSubtle} />
                  </TouchableOpacity>
                  <View style={styles.rowDivider} />
                </>
              )}

              <TouchableOpacity
                style={styles.actionRow}
                activeOpacity={0.75}
                onPress={() => {
                  triggerSelectionHaptic();
                  setView('report');
                }}
              >
                <View style={[styles.actionIcon, { backgroundColor: '#fffbeb' }]}>
                  <Ionicons name="flag-outline" size={18} color="#d97706" />
                </View>
                <Text style={styles.actionText}>Report User / Listing</Text>
                <Ionicons name="chevron-forward" size={16} color={COLORS.inkSubtle} />
              </TouchableOpacity>

              <View style={styles.rowDivider} />

              <TouchableOpacity
                style={styles.actionRow}
                activeOpacity={0.75}
                onPress={() => {
                  triggerSelectionHaptic();
                  handleClose();
                  onBlockUser();
                }}
              >
                <View style={[styles.actionIcon, { backgroundColor: '#f1f5f9' }]}>
                  <Ionicons name="ban-outline" size={18} color={COLORS.inkSecondary} />
                </View>
                <Text style={styles.actionText}>Block {otherName}</Text>
              </TouchableOpacity>

              <View style={styles.rowDivider} />

              <TouchableOpacity
                style={styles.actionRow}
                activeOpacity={0.75}
                onPress={() => {
                  triggerSelectionHaptic();
                  handleClose();
                  onDeleteChat();
                }}
              >
                <View style={[styles.actionIcon, { backgroundColor: '#ffe4e6' }]}>
                  <Ionicons name="trash-outline" size={18} color="#be123c" />
                </View>
                <Text style={styles.actionTextDanger}>Delete Chat</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.cardBody}>
              <View style={styles.reportHeader}>
                <TouchableOpacity
                  style={styles.reportBackBtn}
                  activeOpacity={0.75}
                  onPress={() => {
                    triggerSelectionHaptic();
                    setView('menu');
                  }}
                >
                  <Ionicons name="arrow-back" size={19} color={COLORS.inkPrimary} />
                </TouchableOpacity>
                <Text style={styles.reportTitle}>Report Conversation</Text>
                <View style={{ width: 34 }} />
              </View>

              <ScrollView
                style={styles.reportScroll}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
              >
                {REPORT_REASONS.map((reason) => {
                  const selected = selectedReason === reason;
                  return (
                    <TouchableOpacity
                      key={reason}
                      activeOpacity={0.75}
                      style={[styles.reasonRow, selected && styles.reasonRowSelected]}
                      onPress={() => {
                        triggerSelectionHaptic();
                        setSelectedReason(reason);
                      }}
                    >
                      <View style={[styles.radioOuter, selected && styles.radioOuterActive]}>
                        {selected && <View style={styles.radioInner} />}
                      </View>
                      <Text style={[styles.reasonText, selected && styles.reasonTextSelected]}>
                        {reason}
                      </Text>
                    </TouchableOpacity>
                  );
                })}

                <TextInput
                  style={styles.noteInput}
                  placeholder="Add brief details (optional)..."
                  placeholderTextColor={COLORS.inkSubtle}
                  value={reportNote}
                  onChangeText={setReportNote}
                  multiline
                  maxLength={280}
                />
              </ScrollView>

              <TouchableOpacity
                style={styles.submitBtn}
                activeOpacity={0.85}
                onPress={() => {
                  triggerSelectionHaptic();
                  const reason = selectedReason;
                  const note = reportNote.trim();
                  handleClose();
                  onSubmitReport(reason, note);
                }}
              >
                <Text style={styles.submitBtnText}>Submit Report</Text>
              </TouchableOpacity>
            </View>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
};

export default ChatOptionsModal;

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.34)',
    justifyContent: 'flex-end',
    paddingHorizontal: 14,
    paddingBottom: Platform.OS === 'ios' ? 28 : 18,
  },
  sheetCard: {
    width: '100%',
    maxWidth: 460,
    alignSelf: 'center',
    borderRadius: 26,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor:
      Platform.OS === 'ios' ? 'rgba(255, 255, 255, 0.90)' : 'rgba(15, 23, 42, 0.08)',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.16,
    shadowRadius: 24,
    elevation: 14,
  },
  glassVeil: {
    backgroundColor:
      Platform.OS === 'ios' ? 'rgba(255, 255, 255, 0.84)' : 'rgba(255, 255, 255, 0.98)',
  },
  cardBody: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 16,
  },
  handleBar: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#cbd5e1',
    alignSelf: 'center',
    marginBottom: 14,
  },
  sectionOverline: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.7,
    textTransform: 'uppercase',
    color: COLORS.inkMuted,
    marginBottom: 10,
  },
  swatchesRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 14,
  },
  swatchItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 6,
    borderRadius: 14,
  },
  swatchItemActive: {
    backgroundColor: 'rgba(15, 23, 42, 0.04)',
  },
  swatchCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1.5,
    borderColor: 'rgba(15, 23, 42, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    marginBottom: 5,
  },
  swatchCircleActive: {
    borderColor: COLORS.brandRose,
    borderWidth: 2,
  },
  swatchAccentDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
  },
  swatchCheckBadge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: COLORS.brandRose,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#ffffff',
  },
  swatchLabel: {
    fontSize: 11.5,
    fontWeight: '500',
    color: COLORS.inkMuted,
  },
  swatchLabelActive: {
    color: COLORS.inkPrimary,
    fontWeight: '700',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: COLORS.borderLight,
    marginBottom: 6,
  },
  rowDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: COLORS.borderSubtle,
    marginLeft: 48,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 11,
    gap: 12,
  },
  actionIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionText: {
    flex: 1,
    fontSize: 14.5,
    fontWeight: '600',
    color: COLORS.inkPrimary,
  },
  actionTextDanger: {
    flex: 1,
    fontSize: 14.5,
    fontWeight: '700',
    color: '#be123c',
  },

  // Report sub-view
  reportHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  reportBackBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reportTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.inkPrimary,
  },
  reportScroll: {
    maxHeight: 300,
    marginBottom: 14,
  },
  reasonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'transparent',
    gap: 10,
    marginBottom: 4,
  },
  reasonRowSelected: {
    backgroundColor: '#fff1f2',
    borderColor: '#fecdd3',
  },
  radioOuter: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: COLORS.inkSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOuterActive: {
    borderColor: COLORS.brandRose,
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: COLORS.brandRose,
  },
  reasonText: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '500',
    color: COLORS.inkSecondary,
  },
  reasonTextSelected: {
    color: COLORS.inkPrimary,
    fontWeight: '700',
  },
  noteInput: {
    marginTop: 8,
    backgroundColor: COLORS.surfaceSubtle,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 68,
    fontSize: 13.5,
    color: COLORS.inkPrimary,
    textAlignVertical: 'top',
  },
  submitBtn: {
    backgroundColor: COLORS.inkPrimary,
    borderRadius: RADII.pill,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitBtnText: {
    color: '#ffffff',
    fontSize: 14.5,
    fontWeight: '700',
  },
});
