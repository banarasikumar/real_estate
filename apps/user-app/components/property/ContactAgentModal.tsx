import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  TextInput,
  ActivityIndicator,
  Image,
  Dimensions,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { createEnquiry, getOrCreateConversation, useAuth } from '@repo/api';
import { triggerSelectionHaptic, triggerSuccessHaptic } from '../../utils/haptics';
import { useAppTheme } from '../../theme/ThemeProvider';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

export interface ContactAgentModalProps {
  visible: boolean;
  onClose: () => void;
  mode?: 'contact' | 'availability';
  listType?: 'SALE' | 'RENT' | string;
  propertyId: string;
  propertyTitle: string;
  propertyPriceFormatted: string;
  propertyImageUrl?: string;
  agentName: string;
  agentAvatarUrl: string;
  agentAgency: string;
  ownerId?: string;
  initialMessage?: string;
  onChatWithAgent?: () => void;
}

const CONTACT_QUICK_CHIPS = [
  'Is the price negotiable?',
  'Share floor plan & brochure',
  'When can I schedule a visit?',
  'What are the maintenance charges?',
];

const AVAILABILITY_QUICK_CHIPS = [
  'Is this home currently available?',
  'What is the earliest move-in date?',
  'Are society charges included in rent?',
  'When can I schedule a visit?',
];

export const ContactAgentModal: React.FC<ContactAgentModalProps> = ({
  visible,
  onClose,
  mode,
  listType,
  propertyId,
  propertyTitle,
  propertyPriceFormatted,
  propertyImageUrl,
  agentName,
  agentAvatarUrl,
  agentAgency,
  ownerId,
  initialMessage,
  onChatWithAgent,
}) => {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const { colors, shadows } = useAppTheme();

  const [message, setMessage] = useState(initialMessage || '');
  const [submitting, setSubmitting] = useState(false);
  const [isConfirmed, setIsConfirmed] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isAvailabilityMode =
    mode === 'availability' || (mode === undefined && listType === 'RENT');
  const quickChips = isAvailabilityMode ? AVAILABILITY_QUICK_CHIPS : CONTACT_QUICK_CHIPS;
  const firstName = agentName.split(' ')[0] || 'Advisor';

  // Reset or pre-fill message whenever modal opens/closes or switches property
  useEffect(() => {
    if (!visible) {
      setIsConfirmed(false);
      setSubmitting(false);
      setErrorMessage(null);
      setMessage('');
    } else if (initialMessage) {
      setMessage(initialMessage);
    }
  }, [visible, propertyId, initialMessage]);

  const handleResetAndClose = () => {
    setIsConfirmed(false);
    setSubmitting(false);
    setErrorMessage(null);
    setMessage('');
    onClose();
  };

  const handleChipPress = (chipText: string) => {
    triggerSelectionHaptic();
    setErrorMessage(null);
    setMessage((prev) => {
      const trimmed = prev.trim();
      if (!trimmed) return `Hi ${firstName}, ${chipText.charAt(0).toLowerCase()}${chipText.slice(1)}`;
      if (trimmed.toLowerCase().includes(chipText.toLowerCase())) return prev;
      return `${trimmed}\n• ${chipText}`;
    });
  };

  const handleSubmit = async () => {
    const trimmed = message.trim();
    if (!trimmed) {
      setErrorMessage('Please enter a message or tap one of the quick questions above.');
      return;
    }

    setSubmitting(true);
    setErrorMessage(null);
    try {
      const res = await createEnquiry(
        propertyId,
        trimmed,
        user?.id || null,
        ownerId || null
      );

      if (user?.id && ownerId) {
        try {
          await getOrCreateConversation(propertyId, user.id, ownerId, trimmed);
        } catch (convErr) {
          console.warn('Could not auto-create conversation thread:', convErr);
        }
      }

      if (res && res.success === false && res.error) {
        throw res.error;
      }

      triggerSuccessHaptic();
      setIsConfirmed(true);
    } catch (err: any) {
      console.error('Error submitting enquiry:', err);
      setErrorMessage(err?.message || 'Unable to send your enquiry right now. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenChat = () => {
    triggerSelectionHaptic();
    handleResetAndClose();
    if (onChatWithAgent) {
      onChatWithAgent();
    } else {
      router.push('/(tabs)/messages');
    }
  };

  const bottomPad = Math.max(insets.bottom, 14) + 8;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      statusBarTranslucent
      onRequestClose={handleResetAndClose}
    >
      <View style={styles.backdropOverlay}>
        <TouchableOpacity
          style={styles.backdropDismissArea}
          activeOpacity={1}
          onPress={handleResetAndClose}
        />

        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={[
            styles.bottomSheetCard,
            {
              backgroundColor: colors.surface,
              borderColor: colors.borderHairline,
            },
            shadows.floating,
          ]}
        >
          <View style={[styles.sheetContent, { paddingBottom: bottomPad }]}>
            <View style={styles.handleContainer}>
              <View style={[styles.sheetDragHandle, { backgroundColor: colors.borderHairline }]} />
            </View>

            {isConfirmed ? (
              <View style={styles.confirmedContainer}>
                <View style={[styles.celebrateOuterRing, { backgroundColor: colors.brandSoft }]}>
                  <View style={[styles.celebrateInnerCircle, { backgroundColor: colors.brandPrimary }]}>
                    <Ionicons name="checkmark" size={34} color={colors.brandForeground} />
                  </View>
                </View>

                <Text style={[styles.confirmedTitle, { color: colors.inkPrimary }]}>
                  {isAvailabilityMode ? 'Availability Request Sent!' : 'Enquiry Delivered!'}
                </Text>
                <Text style={[styles.confirmedSubtitle, { color: colors.inkSecondary }]}>
                  {isAvailabilityMode
                    ? `We’ve sent your availability check to ${agentName}. They’ll confirm move-in dates and tour slots shortly.`
                    : `Your message has been sent directly to ${agentName}. Continue the conversation in real time anytime.`}
                </Text>

                <View
                  style={[
                    styles.summaryCard,
                    {
                      backgroundColor: colors.surfaceSubtle,
                      borderColor: colors.borderHairline,
                    },
                  ]}
                >
                  <Text style={[styles.summaryPropTitle, { color: colors.inkPrimary }]} numberOfLines={1}>
                    {propertyTitle}
                  </Text>
                  <Text style={[styles.summaryPropPrice, { color: colors.brandPrimary }]}>
                    {propertyPriceFormatted}
                  </Text>
                  <View style={[styles.summaryDivider, { backgroundColor: colors.borderHairline }]} />
                  <View style={styles.summaryAgentRow}>
                    <Image
                      source={{ uri: agentAvatarUrl }}
                      style={[styles.agentAvatar, { backgroundColor: colors.surfaceSubtle }]}
                    />
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.agentName, { color: colors.inkPrimary }]}>{agentName}</Text>
                      <Text style={[styles.agentAgency, { color: colors.inkSecondary }]} numberOfLines={1}>
                        {agentAgency}
                      </Text>
                    </View>
                    <View style={[styles.statusPill, { backgroundColor: colors.brandSoft }]}>
                      <Text style={[styles.statusPillText, { color: colors.brandPrimary }]}>
                        Notified
                      </Text>
                    </View>
                  </View>
                </View>

                <View style={styles.confirmActions}>
                  <TouchableOpacity
                    style={[styles.openChatButton, { backgroundColor: colors.brandPrimary }]}
                    onPress={handleOpenChat}
                    activeOpacity={0.85}
                  >
                    <Ionicons
                      name="chatbubble-ellipses"
                      size={18}
                      color={colors.brandForeground}
                      style={{ marginRight: 7 }}
                    />
                    <Text style={[styles.openChatButtonText, { color: colors.brandForeground }]}>
                      Open Live Chat
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.doneButton, { backgroundColor: colors.surfaceSubtle }]}
                    onPress={handleResetAndClose}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.doneButtonText, { color: colors.inkSecondary }]}>Done</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              <ScrollView
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={styles.formScrollContent}
              >
                <View style={styles.sheetHeader}>
                  <View style={{ flex: 1, paddingRight: 10 }}>
                    <Text style={[styles.sheetMainTitle, { color: colors.inkPrimary }]}>
                      {isAvailabilityMode ? 'Check Availability' : 'Contact Advisor'}
                    </Text>
                    <Text style={[styles.sheetSubTitle, { color: colors.inkSecondary }]} numberOfLines={1}>
                      {isAvailabilityMode
                        ? `Verify move-in dates & lease terms with ${agentName}`
                        : `Direct private message with ${agentName}`}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={handleResetAndClose}
                    style={[styles.sheetCloseButton, { backgroundColor: colors.surfaceSubtle }]}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  >
                    <Ionicons name="close" size={21} color={colors.inkPrimary} />
                  </TouchableOpacity>
                </View>

                {/* Property + Advisor Context Strip */}
                <View
                  style={[
                    styles.contextStrip,
                    {
                      backgroundColor: colors.surfaceSubtle,
                      borderColor: colors.borderHairline,
                    },
                  ]}
                >
                  {propertyImageUrl ? (
                    <Image
                      source={{ uri: propertyImageUrl }}
                      style={[styles.contextThumb, { backgroundColor: colors.borderHairline }]}
                    />
                  ) : null}
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.contextTitle, { color: colors.inkPrimary }]} numberOfLines={1}>
                      {propertyTitle}
                    </Text>
                    <Text style={[styles.contextPrice, { color: colors.brandPrimary }]} numberOfLines={1}>
                      {propertyPriceFormatted}
                    </Text>
                  </View>
                </View>

                {errorMessage && (
                  <View
                    style={[
                      styles.errorBanner,
                      {
                        backgroundColor: colors.dangerSoft,
                        borderColor: colors.dangerBorder,
                      },
                    ]}
                  >
                    <Ionicons name="alert-circle" size={17} color={colors.danger} />
                    <Text style={[styles.errorBannerText, { color: colors.danger }]}>
                      {errorMessage}
                    </Text>
                  </View>
                )}

                {/* Quick Message Chips */}
                <Text style={[styles.sectionLabel, { color: colors.inkSecondary }]}>
                  QUICK QUESTIONS
                </Text>
                <View style={styles.chipsWrap}>
                  {quickChips.map((chip) => (
                    <TouchableOpacity
                      key={chip}
                      style={[
                        styles.quickChip,
                        {
                          backgroundColor: colors.brandSoft,
                          borderColor: colors.brandBorder,
                        },
                      ]}
                      onPress={() => handleChipPress(chip)}
                      activeOpacity={0.78}
                    >
                      <Ionicons
                        name="add-circle-outline"
                        size={14}
                        color={colors.brandPrimary}
                        style={{ marginRight: 5 }}
                      />
                      <Text style={[styles.quickChipText, { color: colors.brandPrimary }]}>
                        {chip}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                {/* Message Input */}
                <Text style={[styles.sectionLabel, { color: colors.inkSecondary }]}>
                  YOUR MESSAGE
                </Text>
                <TextInput
                  style={[
                    styles.messageInput,
                    {
                      backgroundColor: colors.surfaceSubtle,
                      borderColor: colors.borderHairline,
                      color: colors.inkPrimary,
                    },
                  ]}
                  placeholder={
                    isAvailabilityMode
                      ? `Hi ${firstName}, I'd like to check availability and move-in dates for this home...`
                      : `Hi ${firstName}, I'd like to know more about this residence...`
                  }
                  placeholderTextColor={colors.inkMuted}
                  value={message}
                  onChangeText={(text) => {
                    if (errorMessage) setErrorMessage(null);
                    setMessage(text);
                  }}
                  multiline
                  numberOfLines={4}
                />

                {/* Advisor Assurance Row */}
                <View
                  style={[
                    styles.advisorRow,
                    {
                      backgroundColor: colors.surfaceSubtle,
                      borderColor: colors.borderHairline,
                    },
                  ]}
                >
                  <Image
                    source={{ uri: agentAvatarUrl }}
                    style={[styles.agentAvatar, { backgroundColor: colors.borderHairline }]}
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.agentName, { color: colors.inkPrimary }]}>{agentName}</Text>
                    <Text style={[styles.agentAgency, { color: colors.inkSecondary }]} numberOfLines={1}>
                      {agentAgency} • Usually replies within 15 min
                    </Text>
                  </View>
                </View>

                <TouchableOpacity
                  style={[
                    styles.primaryButton,
                    { backgroundColor: colors.brandPrimary },
                    shadows.floating,
                    submitting && { opacity: 0.78 },
                  ]}
                  onPress={handleSubmit}
                  disabled={submitting}
                  activeOpacity={0.86}
                >
                  {submitting ? (
                    <View style={styles.ctaRow}>
                      <ActivityIndicator
                        size="small"
                        color={colors.brandForeground}
                        style={{ marginRight: 8 }}
                      />
                      <Text style={[styles.primaryButtonText, { color: colors.brandForeground }]}>
                        Sending Enquiry...
                      </Text>
                    </View>
                  ) : (
                    <View style={styles.ctaRow}>
                      <Ionicons
                        name="send"
                        size={16}
                        color={colors.brandForeground}
                        style={{ marginRight: 8 }}
                      />
                      <Text style={[styles.primaryButtonText, { color: colors.brandForeground }]}>
                        {isAvailabilityMode
                          ? `Check Availability with ${firstName}`
                          : `Send Message to ${firstName}`}
                      </Text>
                    </View>
                  )}
                </TouchableOpacity>
              </ScrollView>
            )}
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdropOverlay: {
    flex: 1,
    backgroundColor: 'rgba(18, 17, 16, 0.54)',
    justifyContent: 'flex-end',
  },
  backdropDismissArea: {
    flex: 1,
  },
  bottomSheetCard: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: 1,
    maxHeight: SCREEN_HEIGHT * 0.88,
  },
  sheetContent: {
    width: '100%',
  },
  handleContainer: {
    alignItems: 'center',
    paddingVertical: 10,
  },
  sheetDragHandle: {
    width: 40,
    height: 4.5,
    borderRadius: 2.5,
  },
  formScrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 6,
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 14,
  },
  sheetMainTitle: {
    fontSize: 20,
    fontWeight: '800',
  },
  sheetSubTitle: {
    fontSize: 13,
    marginTop: 2,
  },
  sheetCloseButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  contextStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    padding: 10,
    borderWidth: 1,
    marginBottom: 16,
    gap: 10,
  },
  contextThumb: {
    width: 46,
    height: 46,
    borderRadius: 10,
  },
  contextTitle: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  contextPrice: {
    fontSize: 12.5,
    fontWeight: '800',
    marginTop: 2,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 11,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 14,
    gap: 8,
  },
  errorBannerText: {
    fontSize: 12.5,
    fontWeight: '600',
    flex: 1,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
    marginBottom: 8,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  quickChip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 18,
  },
  quickChipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  messageInput: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 13,
    fontSize: 14,
    minHeight: 104,
    textAlignVertical: 'top',
    marginBottom: 14,
  },
  advisorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 16,
    gap: 10,
  },
  agentAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
  },
  agentName: {
    fontSize: 13,
    fontWeight: '700',
  },
  agentAgency: {
    fontSize: 11,
    marginTop: 1,
  },
  primaryButton: {
    paddingVertical: 15,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButtonText: {
    fontSize: 15,
    fontWeight: '700',
  },
  confirmedContainer: {
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 10,
  },
  celebrateOuterRing: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  celebrateInnerCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmedTitle: {
    fontSize: 21,
    fontWeight: '800',
    marginBottom: 6,
  },
  confirmedSubtitle: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
    marginBottom: 16,
  },
  summaryCard: {
    width: '100%',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    marginBottom: 18,
  },
  summaryPropTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  summaryPropPrice: {
    fontSize: 13,
    fontWeight: '800',
    marginTop: 2,
  },
  summaryDivider: {
    height: 1,
    marginVertical: 12,
  },
  summaryAgentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  statusPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  statusPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  confirmActions: {
    width: '100%',
    gap: 10,
  },
  openChatButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 16,
  },
  openChatButtonText: {
    fontSize: 14,
    fontWeight: '700',
  },
  doneButton: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 14,
  },
  doneButtonText: {
    fontSize: 14,
    fontWeight: '600',
  },
});

export default ContactAgentModal;
