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
  onChatWithAgent,
}) => {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();

  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [isConfirmed, setIsConfirmed] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isAvailabilityMode =
    mode === 'availability' || (mode === undefined && listType === 'RENT');
  const quickChips = isAvailabilityMode ? AVAILABILITY_QUICK_CHIPS : CONTACT_QUICK_CHIPS;
  const firstName = agentName.split(' ')[0] || 'Advisor';

  // Reset form state whenever modal closes or switches to a different property
  useEffect(() => {
    if (!visible) {
      setIsConfirmed(false);
      setSubmitting(false);
      setErrorMessage(null);
      setMessage('');
    }
  }, [visible, propertyId]);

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
          style={styles.bottomSheetCard}
        >
          <View style={[styles.sheetContent, { paddingBottom: bottomPad }]}>
            <View style={styles.handleContainer}>
              <View style={styles.sheetDragHandle} />
            </View>

            {isConfirmed ? (
              <View style={styles.confirmedContainer}>
                <View style={styles.celebrateOuterRing}>
                  <View style={styles.celebrateInnerCircle}>
                    <Ionicons name="checkmark" size={34} color="#ffffff" />
                  </View>
                </View>

                <Text style={styles.confirmedTitle}>
                  {isAvailabilityMode ? 'Availability Request Sent!' : 'Enquiry Delivered!'}
                </Text>
                <Text style={styles.confirmedSubtitle}>
                  {isAvailabilityMode
                    ? `We’ve sent your availability check to ${agentName}. They’ll confirm move-in dates and tour slots shortly.`
                    : `Your message has been sent directly to ${agentName}. Continue the conversation in real time anytime.`}
                </Text>

                <View style={styles.summaryCard}>
                  <Text style={styles.summaryPropTitle} numberOfLines={1}>
                    {propertyTitle}
                  </Text>
                  <Text style={styles.summaryPropPrice}>{propertyPriceFormatted}</Text>
                  <View style={styles.summaryDivider} />
                  <View style={styles.summaryAgentRow}>
                    <Image source={{ uri: agentAvatarUrl }} style={styles.agentAvatar} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.agentName}>{agentName}</Text>
                      <Text style={styles.agentAgency} numberOfLines={1}>
                        {agentAgency}
                      </Text>
                    </View>
                    <View style={styles.statusPill}>
                      <Text style={styles.statusPillText}>Notified</Text>
                    </View>
                  </View>
                </View>

                <View style={styles.confirmActions}>
                  <TouchableOpacity
                    style={styles.openChatButton}
                    onPress={handleOpenChat}
                    activeOpacity={0.85}
                  >
                    <Ionicons
                      name="chatbubble-ellipses"
                      size={18}
                      color="#ffffff"
                      style={{ marginRight: 7 }}
                    />
                    <Text style={styles.openChatButtonText}>Open Live Chat</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.doneButton}
                    onPress={handleResetAndClose}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.doneButtonText}>Done</Text>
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
                    <Text style={styles.sheetMainTitle}>
                      {isAvailabilityMode ? 'Check Availability' : 'Contact Advisor'}
                    </Text>
                    <Text style={styles.sheetSubTitle} numberOfLines={1}>
                      {isAvailabilityMode
                        ? `Verify move-in dates & lease terms with ${agentName}`
                        : `Direct private message with ${agentName}`}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={handleResetAndClose}
                    style={styles.sheetCloseButton}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  >
                    <Ionicons name="close" size={21} color="#0f172a" />
                  </TouchableOpacity>
                </View>

                {/* Property + Advisor Context Strip */}
                <View style={styles.contextStrip}>
                  {propertyImageUrl ? (
                    <Image source={{ uri: propertyImageUrl }} style={styles.contextThumb} />
                  ) : null}
                  <View style={{ flex: 1 }}>
                    <Text style={styles.contextTitle} numberOfLines={1}>
                      {propertyTitle}
                    </Text>
                    <Text style={styles.contextPrice} numberOfLines={1}>
                      {propertyPriceFormatted}
                    </Text>
                  </View>
                </View>

                {errorMessage && (
                  <View style={styles.errorBanner}>
                    <Ionicons name="alert-circle" size={17} color="#e11d48" />
                    <Text style={styles.errorBannerText}>{errorMessage}</Text>
                  </View>
                )}

                {/* Quick Message Chips */}
                <Text style={styles.sectionLabel}>QUICK QUESTIONS</Text>
                <View style={styles.chipsWrap}>
                  {quickChips.map((chip) => (
                    <TouchableOpacity
                      key={chip}
                      style={styles.quickChip}
                      onPress={() => handleChipPress(chip)}
                      activeOpacity={0.78}
                    >
                      <Ionicons
                        name="add-circle-outline"
                        size={14}
                        color="#e11d48"
                        style={{ marginRight: 5 }}
                      />
                      <Text style={styles.quickChipText}>{chip}</Text>
                    </TouchableOpacity>
                  ))}
                </View>

                {/* Message Input */}
                <Text style={styles.sectionLabel}>YOUR MESSAGE</Text>
                <TextInput
                  style={styles.messageInput}
                  placeholder={
                    isAvailabilityMode
                      ? `Hi ${firstName}, I'd like to check availability and move-in dates for this home...`
                      : `Hi ${firstName}, I'd like to know more about this residence...`
                  }
                  placeholderTextColor="#94a3b8"
                  value={message}
                  onChangeText={(text) => {
                    if (errorMessage) setErrorMessage(null);
                    setMessage(text);
                  }}
                  multiline
                  numberOfLines={4}
                />

                {/* Advisor Assurance Row */}
                <View style={styles.advisorRow}>
                  <Image source={{ uri: agentAvatarUrl }} style={styles.agentAvatar} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.agentName}>{agentName}</Text>
                    <Text style={styles.agentAgency} numberOfLines={1}>
                      {agentAgency} • Usually replies within 15 min
                    </Text>
                  </View>
                </View>

                <TouchableOpacity
                  style={[styles.primaryButton, submitting && { opacity: 0.78 }]}
                  onPress={handleSubmit}
                  disabled={submitting}
                  activeOpacity={0.86}
                >
                  {submitting ? (
                    <View style={styles.ctaRow}>
                      <ActivityIndicator size="small" color="#ffffff" style={{ marginRight: 8 }} />
                      <Text style={styles.primaryButtonText}>Sending Enquiry...</Text>
                    </View>
                  ) : (
                    <View style={styles.ctaRow}>
                      <Ionicons
                        name="send"
                        size={16}
                        color="#ffffff"
                        style={{ marginRight: 8 }}
                      />
                      <Text style={styles.primaryButtonText}>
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
    backgroundColor: 'rgba(15, 23, 42, 0.52)',
    justifyContent: 'flex-end',
  },
  backdropDismissArea: {
    flex: 1,
  },
  bottomSheetCard: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    maxHeight: SCREEN_HEIGHT * 0.88,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: -6 },
    shadowOpacity: 0.16,
    shadowRadius: 14,
    elevation: 16,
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
    backgroundColor: '#cbd5e1',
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
    color: '#0f172a',
  },
  sheetSubTitle: {
    fontSize: 13,
    color: '#64748b',
    marginTop: 2,
  },
  sheetCloseButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  contextStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderRadius: 14,
    padding: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 16,
    gap: 10,
  },
  contextThumb: {
    width: 46,
    height: 46,
    borderRadius: 10,
    backgroundColor: '#e2e8f0',
  },
  contextTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#0f172a',
  },
  contextPrice: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#e11d48',
    marginTop: 2,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff1f2',
    padding: 11,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#fecdd3',
    marginBottom: 14,
    gap: 8,
  },
  errorBannerText: {
    fontSize: 12.5,
    color: '#e11d48',
    fontWeight: '600',
    flex: 1,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748b',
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
    backgroundColor: '#fff1f2',
    borderWidth: 1,
    borderColor: '#fecdd3',
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 18,
  },
  quickChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#9f1239',
  },
  messageInput: {
    backgroundColor: '#f8fafc',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 13,
    fontSize: 14,
    color: '#0f172a',
    minHeight: 104,
    textAlignVertical: 'top',
    marginBottom: 14,
  },
  advisorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    padding: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 16,
    gap: 10,
  },
  agentAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#e2e8f0',
  },
  agentName: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0f172a',
  },
  agentAgency: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 1,
  },
  primaryButton: {
    backgroundColor: '#e11d48',
    paddingVertical: 15,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#e11d48',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  ctaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButtonText: {
    color: '#ffffff',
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
    backgroundColor: '#ecfdf5',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  celebrateInnerCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#059669',
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmedTitle: {
    fontSize: 21,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 6,
  },
  confirmedSubtitle: {
    fontSize: 13,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 19,
    marginBottom: 16,
  },
  summaryCard: {
    width: '100%',
    backgroundColor: '#f8fafc',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 18,
  },
  summaryPropTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a',
  },
  summaryPropPrice: {
    fontSize: 13,
    fontWeight: '800',
    color: '#e11d48',
    marginTop: 2,
  },
  summaryDivider: {
    height: 1,
    backgroundColor: '#e2e8f0',
    marginVertical: 12,
  },
  summaryAgentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  statusPill: {
    backgroundColor: '#ecfdf5',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  statusPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#059669',
  },
  confirmActions: {
    width: '100%',
    gap: 10,
  },
  openChatButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0f172a',
    paddingVertical: 14,
    borderRadius: 16,
  },
  openChatButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
  doneButton: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: '#f1f5f9',
  },
  doneButtonText: {
    color: '#475569',
    fontSize: 14,
    fontWeight: '600',
  },
});

export default ContactAgentModal;
