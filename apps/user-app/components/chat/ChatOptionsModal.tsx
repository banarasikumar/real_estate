import React, { useEffect, useMemo, useState } from 'react';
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
import { CHAT_THEME_LIST, type ChatThemeId } from './chatThemes';
import { RADII, type ThemePalette } from '../../theme/tokens';
import { useAppTheme } from '../../theme/ThemeProvider';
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
  const { colors, isDark } = useAppTheme();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);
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
              tint={isDark ? 'systemChromeMaterialDark' : 'systemChromeMaterialLight'}
              style={StyleSheet.absoluteFill}
              pointerEvents="none"
            />
          )}
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.glassVeil]} />

          {view === 'menu' ? (
            <View style={styles.cardBody}>
              <View style={styles.handleBar} />

              {/* Clean Header Row */}
              <View style={styles.headerRow}>
                <View style={styles.headerTextCol}>
                  <Text style={styles.headerTitle}>Chat Settings</Text>
                  <Text style={styles.headerSubtitle} numberOfLines={1}>
                    {otherName}
                  </Text>
                </View>

                <TouchableOpacity
                  style={styles.closeCircleBtn}
                  activeOpacity={0.75}
                  onPress={() => {
                    triggerSelectionHaptic();
                    handleClose();
                  }}
                  accessibilityRole="button"
                  accessibilityLabel="Close chat settings"
                >
                  <Ionicons name="close" size={16} color={colors.inkSecondary} />
                </TouchableOpacity>
              </View>

              {/* Live Mini-Wallpaper Theme Picker */}
              <View style={styles.sectionHeaderRow}>
                <Text style={styles.sectionOverline}>Chat Wallpaper</Text>
                <Text style={styles.sectionCaption}>Tap to preview</Text>
              </View>

              <View style={styles.themeCardsRow}>
                {CHAT_THEME_LIST.map((item) => {
                  const isActive = item.id === activeThemeId;
                  return (
                    <TouchableOpacity
                      key={item.id}
                      activeOpacity={0.8}
                      style={styles.themeTile}
                      onPress={() => {
                        triggerSelectionHaptic();
                        onSelectTheme(item.id);
                      }}
                      accessibilityRole="button"
                      accessibilityState={{ selected: isActive }}
                      accessibilityLabel={`${item.name}${item.isDefault ? ' (Default)' : ''} chat wallpaper`}
                    >
                      <View
                        style={[
                          styles.miniPreviewCard,
                          { backgroundColor: item.canvasBg },
                          isActive && styles.miniPreviewCardActive,
                        ]}
                      >
                        {/* Mini Top Header Strip */}
                        <View
                          style={[
                            styles.miniHeaderBar,
                            {
                              backgroundColor: item.headerSolid,
                              borderBottomColor: item.isDark
                                ? 'rgba(255,255,255,0.10)'
                                : 'rgba(27, 22, 24, 0.08)',
                            },
                          ]}
                        >
                          <View
                            style={[
                              styles.miniHeaderDot,
                              {
                                backgroundColor: item.isDark
                                  ? 'rgba(255,255,255,0.34)'
                                  : 'rgba(27, 22, 24, 0.22)',
                              },
                            ]}
                          />
                          <View
                            style={[
                              styles.miniHeaderLine,
                              {
                                backgroundColor: item.isDark
                                  ? 'rgba(255,255,255,0.24)'
                                  : 'rgba(27, 22, 24, 0.14)',
                              },
                            ]}
                          />
                        </View>

                        {/* Mini Chat Bubbles */}
                        <View style={styles.miniChatStage}>
                          <View
                            style={[
                              styles.miniIncomingBubble,
                              {
                                backgroundColor: item.incomingBubbleBg,
                                borderColor: item.incomingBorder,
                              },
                            ]}
                          />
                          <View
                            style={[
                              styles.miniOutgoingBubbleWide,
                              { backgroundColor: item.outgoingBubbleBg },
                            ]}
                          />
                          <View
                            style={[
                              styles.miniOutgoingBubbleShort,
                              { backgroundColor: item.outgoingBubbleBg },
                            ]}
                          />
                        </View>

                        {isActive && (
                          <View style={styles.miniCheckBadge}>
                            <Ionicons name="checkmark" size={11} color={colors.brandForeground} />
                          </View>
                        )}
                      </View>

                      <Text
                        style={[styles.themeName, isActive && styles.themeNameActive]}
                        numberOfLines={1}
                      >
                        {item.name}
                      </Text>

                      {/* Fixed-height badge slot so all 4 tiles stay aligned */}
                      <View style={styles.defaultBadgeSlot}>
                        {item.isDefault ? (
                          <View
                            style={[
                              styles.defaultBadge,
                              isActive && styles.defaultBadgeActive,
                            ]}
                          >
                            <Text
                              style={[
                                styles.defaultBadgeText,
                                isActive && styles.defaultBadgeTextActive,
                              ]}
                            >
                              Default
                            </Text>
                          </View>
                        ) : null}
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Grouped iOS-Style Actions Card */}
              <View style={styles.actionsGroupCard}>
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
                      <View style={[styles.actionIcon, { backgroundColor: colors.brandSoft }]}>
                        <Ionicons name="home-outline" size={17} color={colors.brandPrimary} />
                      </View>
                      <Text style={styles.actionText}>View Property Details</Text>
                      <Ionicons name="chevron-forward" size={16} color={colors.inkSubtle} />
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
                  <View style={[styles.actionIcon, { backgroundColor: colors.luxurySoft }]}>
                    <Ionicons name="flag-outline" size={17} color={colors.luxuryAccent} />
                  </View>
                  <Text style={styles.actionText}>Report User / Listing</Text>
                  <Ionicons name="chevron-forward" size={16} color={colors.inkSubtle} />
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
                  <View style={[styles.actionIcon, { backgroundColor: colors.surfaceSubtle }]}>
                    <Ionicons name="ban-outline" size={17} color={colors.inkSecondary} />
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
                  <View style={[styles.actionIcon, { backgroundColor: colors.dangerSoft }]}>
                    <Ionicons name="trash-outline" size={17} color={colors.danger} />
                  </View>
                  <Text style={styles.actionTextDanger}>Delete Chat</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <View style={styles.cardBody}>
              <View style={styles.handleBar} />
              <View style={styles.reportHeader}>
                <TouchableOpacity
                  style={styles.reportBackBtn}
                  activeOpacity={0.75}
                  onPress={() => {
                    triggerSelectionHaptic();
                    setView('menu');
                  }}
                >
                  <Ionicons name="arrow-back" size={19} color={colors.inkPrimary} />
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
                  placeholderTextColor={colors.inkSubtle}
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

const createStyles = (colors: ThemePalette, isDark: boolean) =>
  StyleSheet.create({
    backdrop: {
      flex: 1,
      backgroundColor: isDark ? 'rgba(0, 0, 0, 0.56)' : 'rgba(27, 22, 24, 0.34)',
      justifyContent: 'flex-end',
      paddingHorizontal: 14,
      paddingBottom: Platform.OS === 'ios' ? 28 : 18,
    },
    sheetCard: {
      width: '100%',
      maxWidth: 460,
      alignSelf: 'center',
      borderRadius: 28,
      overflow: 'hidden',
      borderWidth: 1,
      borderColor: colors.borderHairline,
      shadowColor: isDark ? '#000000' : '#1C1917',
      shadowOffset: { width: 0, height: 12 },
      shadowOpacity: isDark ? 0.36 : 0.16,
      shadowRadius: 26,
      elevation: 14,
    },
    glassVeil: {
      backgroundColor:
        Platform.OS === 'ios'
          ? isDark
            ? 'rgba(24, 22, 20, 0.88)'
            : 'rgba(255, 255, 255, 0.88)'
          : colors.surface,
    },
    cardBody: {
      paddingHorizontal: 16,
      paddingTop: 10,
      paddingBottom: 18,
    },
    handleBar: {
      width: 36,
      height: 4,
      borderRadius: 2,
      backgroundColor: colors.borderHairline,
      alignSelf: 'center',
      marginBottom: 12,
    },
    headerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 14,
    },
    headerTextCol: {
      flex: 1,
      marginRight: 10,
    },
    headerTitle: {
      fontSize: 17,
      fontWeight: '800',
      color: colors.inkPrimary,
      letterSpacing: -0.3,
    },
    headerSubtitle: {
      fontSize: 12.5,
      fontWeight: '500',
      color: colors.inkMuted,
      marginTop: 1,
    },
    closeCircleBtn: {
      width: 30,
      height: 30,
      borderRadius: 15,
      backgroundColor: colors.surfaceSubtle,
      alignItems: 'center',
      justifyContent: 'center',
    },
    sectionHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 10,
    },
    sectionOverline: {
      fontSize: 11,
      fontWeight: '700',
      letterSpacing: 0.7,
      textTransform: 'uppercase',
      color: colors.inkMuted,
    },
    sectionCaption: {
      fontSize: 11,
      fontWeight: '500',
      color: colors.inkSubtle,
    },
    themeCardsRow: {
      flexDirection: 'row',
      gap: 9,
      marginBottom: 16,
    },
    themeTile: {
      flex: 1,
      alignItems: 'center',
    },
    miniPreviewCard: {
      width: '100%',
      height: 84,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.borderHairline,
      overflow: 'hidden',
      position: 'relative',
      marginBottom: 6,
    },
    miniPreviewCardActive: {
      borderWidth: 2,
      borderColor: colors.brandPrimary,
    },
    miniHeaderBar: {
      height: 15,
      paddingHorizontal: 6,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      borderBottomWidth: StyleSheet.hairlineWidth,
    },
    miniHeaderDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
    },
    miniHeaderLine: {
      flex: 1,
      height: 4,
      borderRadius: 2,
      maxWidth: 32,
    },
    miniChatStage: {
      flex: 1,
      paddingHorizontal: 6,
      paddingVertical: 7,
      justifyContent: 'center',
      gap: 5,
    },
    miniIncomingBubble: {
      width: '64%',
      height: 11,
      borderRadius: 5.5,
      borderWidth: StyleSheet.hairlineWidth,
      alignSelf: 'flex-start',
    },
    miniOutgoingBubbleWide: {
      width: '56%',
      height: 11,
      borderRadius: 5.5,
      alignSelf: 'flex-end',
    },
    miniOutgoingBubbleShort: {
      width: '38%',
      height: 10,
      borderRadius: 5,
      alignSelf: 'flex-end',
    },
    miniCheckBadge: {
      position: 'absolute',
      bottom: 5,
      right: 5,
      width: 18,
      height: 18,
      borderRadius: 9,
      backgroundColor: colors.brandPrimary,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1.5,
      borderColor: colors.surface,
    },
    themeName: {
      fontSize: 11.5,
      fontWeight: '600',
      color: colors.inkSecondary,
      textAlign: 'center',
    },
    themeNameActive: {
      color: colors.inkPrimary,
      fontWeight: '800',
    },
    defaultBadgeSlot: {
      height: 19,
      marginTop: 3,
      alignItems: 'center',
      justifyContent: 'center',
    },
    defaultBadge: {
      paddingHorizontal: 7,
      paddingVertical: 2,
      borderRadius: 99,
      backgroundColor: colors.surfaceSubtle,
    },
    defaultBadgeActive: {
      backgroundColor: colors.brandSoft,
    },
    defaultBadgeText: {
      fontSize: 9.5,
      fontWeight: '700',
      color: colors.inkMuted,
    },
    defaultBadgeTextActive: {
      color: colors.brandPrimary,
    },
    actionsGroupCard: {
      backgroundColor: colors.canvas,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: colors.borderHairline,
      overflow: 'hidden',
    },
    rowDivider: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: colors.borderHairline,
      marginLeft: 58,
    },
    actionRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 14,
      paddingVertical: 12.5,
      gap: 12,
    },
    actionIcon: {
      width: 34,
      height: 34,
      borderRadius: 10,
      alignItems: 'center',
      justifyContent: 'center',
    },
    actionText: {
      flex: 1,
      fontSize: 14.5,
      fontWeight: '600',
      color: colors.inkPrimary,
    },
    actionTextDanger: {
      flex: 1,
      fontSize: 14.5,
      fontWeight: '700',
      color: colors.danger,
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
      backgroundColor: colors.surfaceSubtle,
      alignItems: 'center',
      justifyContent: 'center',
    },
    reportTitle: {
      fontSize: 16,
      fontWeight: '700',
      color: colors.inkPrimary,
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
      backgroundColor: colors.brandSoft,
      borderColor: colors.brandBorder,
    },
    radioOuter: {
      width: 18,
      height: 18,
      borderRadius: 9,
      borderWidth: 1.5,
      borderColor: colors.inkSubtle,
      alignItems: 'center',
      justifyContent: 'center',
    },
    radioOuterActive: {
      borderColor: colors.brandPrimary,
    },
    radioInner: {
      width: 10,
      height: 10,
      borderRadius: 5,
      backgroundColor: colors.brandPrimary,
    },
    reasonText: {
      flex: 1,
      fontSize: 13.5,
      fontWeight: '500',
      color: colors.inkSecondary,
    },
    reasonTextSelected: {
      color: colors.inkPrimary,
      fontWeight: '700',
    },
    noteInput: {
      marginTop: 8,
      backgroundColor: colors.surfaceSubtle,
      borderRadius: 14,
      paddingHorizontal: 12,
      paddingVertical: 10,
      minHeight: 68,
      fontSize: 13.5,
      color: colors.inkPrimary,
      textAlignVertical: 'top',
    },
    submitBtn: {
      backgroundColor: colors.brandPrimary,
      borderRadius: RADII.pill,
      height: 46,
      alignItems: 'center',
      justifyContent: 'center',
    },
    submitBtnText: {
      color: colors.brandForeground,
      fontSize: 14.5,
      fontWeight: '700',
    },
  });
