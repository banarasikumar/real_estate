import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';
import { getAppHapticsEnabled } from './localPersistence';

/**
 * Light tactile tick for segmented controls, chips, hearts, and slider steps.
 * Uses Android's native Segment_Tick haptics engine (no VIBRATE permission needed).
 */
export function triggerSelectionHaptic(): void {
  if (!getAppHapticsEnabled()) return;
  if (Platform.OS === 'ios') {
    void Haptics.selectionAsync().catch(() => {});
  } else if (Platform.OS === 'android') {
    void Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Segment_Tick).catch(() => {});
  }
}

/**
 * Confirmation haptic for completed actions (tour booked, enquiry delivered).
 */
export function triggerSuccessHaptic(): void {
  if (!getAppHapticsEnabled()) return;
  if (Platform.OS === 'ios') {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  } else if (Platform.OS === 'android') {
    void Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Confirm).catch(() => {});
  }
}
