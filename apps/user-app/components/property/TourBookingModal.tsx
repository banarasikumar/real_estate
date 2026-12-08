import React, { useState, useMemo } from 'react';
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
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { createEnquiry, getOrCreateConversation, useAuth } from '@repo/api';
import { triggerSelectionHaptic, triggerSuccessHaptic } from '../../utils/haptics';
import { useAppTheme } from '../../theme/ThemeProvider';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

export type TourType = 'IN_PERSON' | 'VIDEO';

export interface TourBookingModalProps {
  visible: boolean;
  onClose: () => void;
  propertyId: string;
  propertyTitle?: string;
  agentName?: string;
  agentAvatarUrl?: string;
  agentAgency?: string;
  ownerId?: string;
  onTourBooked?: (bookingData: {
    tourType: TourType;
    date: string;
    timeSlot: string;
    notes?: string;
  }) => void;
  onChatWithAgent?: () => void;
}

const TIME_SLOTS = ['9:00 AM', '11:00 AM', '1:00 PM', '3:00 PM', '5:00 PM'];

interface DayOption {
  id: string;
  dayOfWeek: string;
  dayNum: number;
  month: string;
  fullDateStr: string;
}

export const TourBookingModal: React.FC<TourBookingModalProps> = ({
  visible,
  onClose,
  propertyId,
  propertyTitle = 'Luxury Architectural Residence',
  agentName = 'Ananya Deshmukh',
  agentAvatarUrl = 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=300&q=85',
  agentAgency = 'Premier Estates Advisory',
  ownerId,
  onTourBooked,
  onChatWithAgent,
}) => {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const { colors, shadows } = useAppTheme();

  const [tourType, setTourType] = useState<TourType>('IN_PERSON');
  const [selectedTimeSlot, setSelectedTimeSlot] = useState<string>(TIME_SLOTS[1]); // default: 11:00 AM
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [isConfirmed, setIsConfirmed] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Generate 7 upcoming days
  const upcomingDays: DayOption[] = useMemo(() => {
    const days: DayOption[] = [];
    const today = new Date();
    for (let i = 0; i < 7; i++) {
      const d = new Date(today);
      d.setDate(today.getDate() + i);
      const dayOfWeek =
        i === 0 ? 'Today' : i === 1 ? 'Tmrw' : d.toLocaleDateString('en-US', { weekday: 'short' });
      const dayNum = d.getDate();
      const month = d.toLocaleDateString('en-US', { month: 'short' });
      const fullDateStr = d.toLocaleDateString('en-US', {
        weekday: 'long',
        month: 'short',
        day: 'numeric',
      });
      const id = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      days.push({
        id,
        dayOfWeek,
        dayNum,
        month,
        fullDateStr,
      });
    }
    return days;
  }, []);

  const [selectedDayId, setSelectedDayId] = useState<string>(upcomingDays[0]?.id || '');

  const selectedDay = useMemo(() => {
    return upcomingDays.find((d) => d.id === selectedDayId) || upcomingDays[0];
  }, [upcomingDays, selectedDayId]);

  const handleResetAndClose = () => {
    setIsConfirmed(false);
    setLoading(false);
    setErrorMessage(null);
    setNotes('');
    onClose();
  };

  const handleBookTour = async () => {
    setLoading(true);
    setErrorMessage(null);

    const tourLabel = tourType === 'IN_PERSON' ? 'In-Person Tour' : 'Live Video Walkthrough';
    const enquiryMessage =
      `[TOUR REQUEST - ${tourLabel}]\n` +
      `Property: ${propertyTitle}\n` +
      `Date: ${selectedDay?.fullDateStr || 'Upcoming'}\n` +
      `Time Slot: ${selectedTimeSlot}\n` +
      (notes.trim() ? `Notes: ${notes.trim()}\n` : '');

    try {
      const res = await createEnquiry(propertyId, enquiryMessage, user?.id || null, ownerId || null);

      if (user?.id && ownerId) {
        try {
          await getOrCreateConversation(propertyId, user.id, ownerId, enquiryMessage);
        } catch (convErr) {
          console.warn('Could not initialize conversation:', convErr);
        }
      }

      if (res && res.success === false && res.error) {
        throw res.error;
      }

      onTourBooked?.({
        tourType,
        date: selectedDay?.fullDateStr || selectedDayId,
        timeSlot: selectedTimeSlot,
        notes: notes.trim() || undefined,
      });

      triggerSuccessHaptic();
      setIsConfirmed(true);
    } catch (err: any) {
      console.error('Error booking tour:', err);
      setErrorMessage(err?.message || 'Failed to submit tour request. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleOpenChat = () => {
    handleResetAndClose();
    if (onChatWithAgent) {
      onChatWithAgent();
    } else {
      router.push('/(tabs)/messages');
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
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
          <View style={[styles.sheetSafeContent, { paddingBottom: Math.max(insets.bottom, 14) + 6 }]}>
            {/* Pull Down Pill Handle */}
            <View style={styles.handleContainer}>
              <View style={[styles.sheetDragHandle, { backgroundColor: colors.borderHairline }]} />
            </View>

            {/* If Confirmed: Celebratory Confirmation View */}
            {isConfirmed ? (
              <View style={styles.confirmedContainer}>
                <View style={[styles.celebrateOuterRing, { backgroundColor: colors.brandSoft }]}>
                  <View style={[styles.celebrateInnerCircle, { backgroundColor: colors.brandPrimary }]}>
                    <Ionicons name="checkmark" size={38} color={colors.brandForeground} />
                  </View>
                </View>

                <Text style={[styles.confirmedTitle, { color: colors.inkPrimary }]}>
                  Tour Scheduled!
                </Text>
                <Text style={[styles.confirmedSubtitle, { color: colors.inkSecondary }]}>
                  Your appointment request has been confirmed with {agentName}.
                </Text>

                {/* Booking Summary Card */}
                <View
                  style={[
                    styles.confirmationSummaryCard,
                    {
                      backgroundColor: colors.surfaceSubtle,
                      borderColor: colors.borderHairline,
                    },
                  ]}
                >
                  <View style={styles.summaryPropertyRow}>
                    <MaterialCommunityIcons
                      name="home-city-outline"
                      size={20}
                      color={colors.inkPrimary}
                    />
                    <Text style={[styles.summaryPropertyTitle, { color: colors.inkPrimary }]} numberOfLines={1}>
                      {propertyTitle}
                    </Text>
                  </View>

                  <View style={[styles.summaryDivider, { backgroundColor: colors.borderHairline }]} />

                  <View style={styles.summaryDetailsGrid}>
                    <View style={styles.summaryDetailItem}>
                      <Text style={[styles.summaryDetailLabel, { color: colors.inkSecondary }]}>
                        TOUR FORMAT
                      </Text>
                      <View style={styles.summaryDetailValueRow}>
                        <Ionicons
                          name={tourType === 'IN_PERSON' ? 'walk' : 'videocam'}
                          size={15}
                          color={colors.brandPrimary}
                        />
                        <Text style={[styles.summaryDetailValueText, { color: colors.inkPrimary }]}>
                          {tourType === 'IN_PERSON' ? 'In-Person Tour' : 'Live Video'}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.summaryDetailItem}>
                      <Text style={[styles.summaryDetailLabel, { color: colors.inkSecondary }]}>
                        DATE & TIME
                      </Text>
                      <View style={styles.summaryDetailValueRow}>
                        <Ionicons name="calendar-outline" size={15} color={colors.brandPrimary} />
                        <Text style={[styles.summaryDetailValueText, { color: colors.inkPrimary }]}>
                          {selectedDay?.dayOfWeek}, {selectedTimeSlot}
                        </Text>
                      </View>
                    </View>
                  </View>

                  <View style={[styles.summaryDivider, { backgroundColor: colors.borderHairline }]} />

                  {/* Agent Info in Summary */}
                  <View style={styles.summaryAgentRow}>
                    <Image
                      source={{ uri: agentAvatarUrl }}
                      style={[styles.summaryAgentAvatar, { backgroundColor: colors.borderHairline }]}
                    />
                    <View style={styles.summaryAgentInfo}>
                      <Text style={[styles.summaryAgentName, { color: colors.inkPrimary }]}>
                        {agentName}
                      </Text>
                      <Text style={[styles.summaryAgentAgency, { color: colors.inkSecondary }]}>
                        {agentAgency}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.summaryStatusPill,
                        {
                          backgroundColor: colors.warningSoft,
                          borderColor: colors.warningBorder,
                        },
                      ]}
                    >
                      <Text style={[styles.summaryStatusText, { color: colors.warning }]}>
                        Pending Confirmation
                      </Text>
                    </View>
                  </View>
                </View>

                {/* Confirmation Notice */}
                <View
                  style={[
                    styles.calendarNoticeBox,
                    {
                      backgroundColor: colors.brandSoft,
                      borderColor: colors.brandBorder,
                    },
                  ]}
                >
                  <Ionicons name="mail-unread-outline" size={18} color={colors.brandPrimary} />
                  <Text style={[styles.calendarNoticeText, { color: colors.brandPrimary }]}>
                    A calendar invite and location details have been dispatched to your verified account email.
                  </Text>
                </View>

                {/* Action Buttons */}
                <View style={styles.confirmationActionsRow}>
                  <TouchableOpacity
                    style={[styles.chatAgentPrimaryButton, { backgroundColor: colors.brandPrimary }]}
                    onPress={handleOpenChat}
                    activeOpacity={0.85}
                  >
                    <Ionicons
                      name="chatbubble-ellipses"
                      size={18}
                      color={colors.brandForeground}
                      style={{ marginRight: 6 }}
                    />
                    <Text style={[styles.chatAgentPrimaryText, { color: colors.brandForeground }]}>
                      Chat with Agent
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.doneSecondaryButton, { backgroundColor: colors.surfaceSubtle }]}
                    onPress={handleResetAndClose}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.doneSecondaryText, { color: colors.inkSecondary }]}>
                      Done
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              /* Booking Form View */
              <ScrollView
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={styles.formScrollContent}
              >
                {/* Header Row with Close */}
                <View style={styles.sheetHeader}>
                  <View style={{ flex: 1, paddingRight: 10 }}>
                    <Text style={[styles.sheetMainTitle, { color: colors.inkPrimary }]}>
                      Schedule a Tour
                    </Text>
                    <Text style={[styles.sheetSubTitle, { color: colors.inkSecondary }]} numberOfLines={1}>
                      {propertyTitle}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={handleResetAndClose}
                    style={[styles.sheetCloseButton, { backgroundColor: colors.surfaceSubtle }]}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  >
                    <Ionicons name="close" size={22} color={colors.inkPrimary} />
                  </TouchableOpacity>
                </View>

                {/* Error Banner if any */}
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
                    <Ionicons name="alert-circle" size={18} color={colors.danger} />
                    <Text style={[styles.errorBannerText, { color: colors.danger }]}>
                      {errorMessage}
                    </Text>
                  </View>
                )}

                {/* 1. Tour Type Segmented Control */}
                <View style={styles.sectionBlock}>
                  <Text style={[styles.sectionLabel, { color: colors.inkSecondary }]}>
                    TOUR TYPE
                  </Text>
                  <View
                    style={[
                      styles.segmentedContainer,
                      {
                        backgroundColor: colors.surfaceSubtle,
                        borderColor: colors.borderHairline,
                      },
                    ]}
                  >
                    <TouchableOpacity
                      activeOpacity={0.8}
                      style={[
                        styles.segmentButton,
                        tourType === 'IN_PERSON' && [
                          styles.segmentButtonActive,
                          {
                            backgroundColor: colors.surface,
                            shadowColor: colors.inkPrimary,
                          },
                        ],
                      ]}
                      onPress={() => {
                        triggerSelectionHaptic();
                        setTourType('IN_PERSON');
                      }}
                    >
                      <Ionicons
                        name="walk"
                        size={17}
                        color={tourType === 'IN_PERSON' ? colors.brandPrimary : colors.inkSecondary}
                        style={{ marginRight: 6 }}
                      />
                      <Text
                        style={[
                          styles.segmentButtonText,
                          { color: tourType === 'IN_PERSON' ? colors.inkPrimary : colors.inkSecondary },
                          tourType === 'IN_PERSON' && styles.segmentButtonTextActive,
                        ]}
                      >
                        In-Person Tour
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      activeOpacity={0.8}
                      style={[
                        styles.segmentButton,
                        tourType === 'VIDEO' && [
                          styles.segmentButtonActive,
                          {
                            backgroundColor: colors.surface,
                            shadowColor: colors.inkPrimary,
                          },
                        ],
                      ]}
                      onPress={() => {
                        triggerSelectionHaptic();
                        setTourType('VIDEO');
                      }}
                    >
                      <Ionicons
                        name="videocam"
                        size={17}
                        color={tourType === 'VIDEO' ? colors.brandPrimary : colors.inkSecondary}
                        style={{ marginRight: 6 }}
                      />
                      <Text
                        style={[
                          styles.segmentButtonText,
                          { color: tourType === 'VIDEO' ? colors.inkPrimary : colors.inkSecondary },
                          tourType === 'VIDEO' && styles.segmentButtonTextActive,
                        ]}
                      >
                        Live Video Walkthrough
                      </Text>
                    </TouchableOpacity>
                  </View>

                  <View style={styles.tourTypeInfoRow}>
                    <Ionicons
                      name={tourType === 'IN_PERSON' ? 'walk-outline' : 'videocam-outline'}
                      size={15}
                      color={colors.inkSecondary}
                      style={{ marginRight: 6 }}
                    />
                    <Text style={[styles.tourTypeDescription, { color: colors.inkSecondary }]}>
                      {tourType === 'IN_PERSON'
                        ? 'Meet with the listing advisor on-site for a private 45-minute tour.'
                        : 'HD live video walkthrough with real-time room Q&A.'}
                    </Text>
                  </View>
                </View>

                {/* 2. Horizontal Scrollable Date Picker Row for Next 7 Days */}
                <View style={styles.sectionBlock}>
                  <View style={styles.sectionLabelRow}>
                    <Text style={[styles.sectionLabel, { color: colors.inkSecondary, marginBottom: 0 }]}>
                      SELECT DATE
                    </Text>
                    <Text style={[styles.selectedDateSub, { color: colors.brandPrimary }]}>
                      {selectedDay ? selectedDay.fullDateStr : ''}
                    </Text>
                  </View>

                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.datePickerScroll}
                  >
                    {upcomingDays.map((day) => {
                      const isSelected = day.id === selectedDayId;
                      return (
                        <TouchableOpacity
                          key={day.id}
                          activeOpacity={0.8}
                          style={[
                            styles.dateCard,
                            {
                              backgroundColor: isSelected ? colors.brandPrimary : colors.surfaceSubtle,
                              borderColor: isSelected ? colors.brandPrimary : colors.borderHairline,
                            },
                          ]}
                          onPress={() => {
                            triggerSelectionHaptic();
                            setSelectedDayId(day.id);
                          }}
                        >
                          <Text
                            style={[
                              styles.dateCardDayOfWeek,
                              { color: isSelected ? colors.brandForeground : colors.inkSecondary },
                            ]}
                          >
                            {day.dayOfWeek}
                          </Text>
                          <Text
                            style={[
                              styles.dateCardDayNum,
                              { color: isSelected ? colors.brandForeground : colors.inkPrimary },
                            ]}
                          >
                            {day.dayNum}
                          </Text>
                          <Text
                            style={[
                              styles.dateCardMonth,
                              { color: isSelected ? colors.brandForeground : colors.inkSecondary },
                            ]}
                          >
                            {day.month}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </View>

                {/* 3. Time Slot Pills */}
                <View style={styles.sectionBlock}>
                  <Text style={[styles.sectionLabel, { color: colors.inkSecondary }]}>
                    SELECT TIME SLOT
                  </Text>
                  <View style={styles.timeSlotsGrid}>
                    {TIME_SLOTS.map((slot) => {
                      const isSelected = slot === selectedTimeSlot;
                      return (
                        <TouchableOpacity
                          key={slot}
                          activeOpacity={0.8}
                          style={[
                            styles.timeSlotPill,
                            {
                              backgroundColor: isSelected ? colors.brandPrimary : colors.surfaceSubtle,
                              borderColor: isSelected ? colors.brandPrimary : colors.borderHairline,
                            },
                          ]}
                          onPress={() => {
                            triggerSelectionHaptic();
                            setSelectedTimeSlot(slot);
                          }}
                        >
                          <Ionicons
                            name="time-outline"
                            size={14}
                            color={isSelected ? colors.brandForeground : colors.inkSecondary}
                            style={{ marginRight: 5 }}
                          />
                          <Text
                            style={[
                              styles.timeSlotText,
                              { color: isSelected ? colors.brandForeground : colors.inkPrimary },
                              isSelected && styles.timeSlotTextActive,
                            ]}
                          >
                            {slot}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>

                {/* 4. Optional Message / Notes Input */}
                <View style={styles.sectionBlock}>
                  <Text style={[styles.sectionLabel, { color: colors.inkSecondary }]}>
                    SPECIAL REQUESTS OR QUESTIONS (OPTIONAL)
                  </Text>
                  <TextInput
                    style={[
                      styles.notesInput,
                      {
                        backgroundColor: colors.surfaceSubtle,
                        borderColor: colors.borderHairline,
                        color: colors.inkPrimary,
                      },
                    ]}
                    placeholder="E.g., Society maintenance details, covered parking access, or preferred move-in window..."
                    placeholderTextColor={colors.inkMuted}
                    value={notes}
                    onChangeText={setNotes}
                    multiline
                    numberOfLines={3}
                  />
                </View>

                {/* Agent Assurance Bar */}
                <View
                  style={[
                    styles.agentAssuranceRow,
                    {
                      backgroundColor: colors.surfaceSubtle,
                      borderColor: colors.borderHairline,
                    },
                  ]}
                >
                  <Image
                    source={{ uri: agentAvatarUrl }}
                    style={[styles.agentSmallAvatar, { backgroundColor: colors.borderHairline }]}
                  />
                  <View style={styles.agentAssuranceTextGroup}>
                    <Text style={[styles.agentAssuranceTitle, { color: colors.inkPrimary }]}>
                      Hosted by {agentName}
                    </Text>
                    <Text style={[styles.agentAssuranceSubtitle, { color: colors.inkSecondary }]}>
                      {agentAgency} • Verified Tour Host
                    </Text>
                  </View>
                </View>

                {/* Primary CTA Button with Loading State */}
                <TouchableOpacity
                  style={[
                    styles.primaryCTAButton,
                    { backgroundColor: colors.brandPrimary },
                    shadows.floating,
                    loading && { opacity: 0.8 },
                  ]}
                  onPress={handleBookTour}
                  disabled={loading}
                  activeOpacity={0.85}
                >
                  {loading ? (
                    <View style={styles.loadingRow}>
                      <ActivityIndicator
                        size="small"
                        color={colors.brandForeground}
                        style={{ marginRight: 8 }}
                      />
                      <Text style={[styles.primaryCTAText, { color: colors.brandForeground }]}>
                        Securing Appointment...
                      </Text>
                    </View>
                  ) : (
                    <View style={styles.ctaRow}>
                      <Ionicons
                        name="calendar"
                        size={18}
                        color={colors.brandForeground}
                        style={{ marginRight: 8 }}
                      />
                      <Text style={[styles.primaryCTAText, { color: colors.brandForeground }]}>
                        Request Tour with {agentName}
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
    maxHeight: SCREEN_HEIGHT * 0.9,
  },
  sheetSafeContent: {
    paddingBottom: 16,
  },
  handleContainer: {
    alignItems: 'center',
    paddingVertical: 10,
  },
  sheetDragHandle: {
    width: 40,
    height: 5,
    borderRadius: 3,
  },
  formScrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 24,
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  sheetMainTitle: {
    fontSize: 20,
    fontWeight: '800',
  },
  sheetSubTitle: {
    fontSize: 13,
    marginTop: 2,
    maxWidth: 260,
  },
  sheetCloseButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 14,
    gap: 8,
  },
  errorBannerText: {
    fontSize: 13,
    fontWeight: '600',
    flex: 1,
  },
  sectionBlock: {
    marginBottom: 18,
  },
  sectionLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
    marginBottom: 8,
  },
  selectedDateSub: {
    fontSize: 12,
    fontWeight: '600',
  },
  segmentedContainer: {
    flexDirection: 'row',
    borderRadius: 16,
    padding: 4,
    borderWidth: 1,
  },
  segmentButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 12,
  },
  segmentButtonActive: {
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  segmentButtonText: {
    fontSize: 13,
    fontWeight: '600',
  },
  segmentButtonTextActive: {
    fontWeight: '700',
  },
  tourTypeInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    paddingHorizontal: 4,
  },
  tourTypeDescription: {
    fontSize: 12,
    lineHeight: 16,
    flex: 1,
  },
  datePickerScroll: {
    gap: 8,
    paddingBottom: 4,
  },
  dateCard: {
    width: 62,
    paddingVertical: 12,
    borderRadius: 16,
    alignItems: 'center',
    borderWidth: 1.5,
  },
  dateCardDayOfWeek: {
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  dateCardDayNum: {
    fontSize: 18,
    fontWeight: '800',
    marginVertical: 2,
  },
  dateCardMonth: {
    fontSize: 11,
    fontWeight: '600',
  },
  timeSlotsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  timeSlotPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1.5,
  },
  timeSlotText: {
    fontSize: 13,
    fontWeight: '600',
  },
  timeSlotTextActive: {
    fontWeight: '700',
  },
  notesInput: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    fontSize: 13,
    minHeight: 70,
    textAlignVertical: 'top',
  },
  agentAssuranceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 16,
    gap: 10,
  },
  agentSmallAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
  },
  agentAssuranceTextGroup: {
    flex: 1,
  },
  agentAssuranceTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  agentAssuranceSubtitle: {
    fontSize: 11,
  },
  primaryCTAButton: {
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
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryCTAText: {
    fontSize: 15,
    fontWeight: '700',
  },
  confirmedContainer: {
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 24,
  },
  celebrateOuterRing: {
    width: 76,
    height: 76,
    borderRadius: 38,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  celebrateInnerCircle: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmedTitle: {
    fontSize: 22,
    fontWeight: '800',
    marginBottom: 6,
  },
  confirmedSubtitle: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 18,
    paddingHorizontal: 12,
  },
  confirmationSummaryCard: {
    width: '100%',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    marginBottom: 14,
  },
  summaryPropertyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  summaryPropertyTitle: {
    fontSize: 14,
    fontWeight: '700',
    flex: 1,
  },
  summaryDivider: {
    height: 1,
    marginVertical: 12,
  },
  summaryDetailsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  summaryDetailItem: {
    flex: 1,
  },
  summaryDetailLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  summaryDetailValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  summaryDetailValueText: {
    fontSize: 13,
    fontWeight: '700',
  },
  summaryAgentRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  summaryAgentAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    marginRight: 10,
  },
  summaryAgentInfo: {
    flex: 1,
  },
  summaryAgentName: {
    fontSize: 13,
    fontWeight: '700',
  },
  summaryAgentAgency: {
    fontSize: 11,
  },
  summaryStatusPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
  },
  summaryStatusText: {
    fontSize: 10,
    fontWeight: '700',
  },
  calendarNoticeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 20,
    gap: 10,
  },
  calendarNoticeText: {
    fontSize: 12,
    lineHeight: 16,
    flex: 1,
  },
  confirmationActionsRow: {
    width: '100%',
    gap: 10,
  },
  chatAgentPrimaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 16,
  },
  chatAgentPrimaryText: {
    fontSize: 14,
    fontWeight: '700',
  },
  doneSecondaryButton: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 14,
  },
  doneSecondaryText: {
    fontSize: 14,
    fontWeight: '600',
  },
});

export default TourBookingModal;
