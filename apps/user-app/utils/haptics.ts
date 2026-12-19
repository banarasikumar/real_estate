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

export type HeroHapticZone = 'sky' | 'villa' | 'water';

/**
 * Zone-tuned tactile pulse for the interactive login welcome panorama.
 * - sky: light atmospheric tick
 * - villa: crisp architectural tap
 * - water: soft liquid droplet pulse
 */
export function triggerHeroZoneHaptic(zone: HeroHapticZone): void {
  if (!getAppHapticsEnabled()) return;
  if (Platform.OS === 'ios') {
    const style =
      zone === 'villa'
        ? Haptics.ImpactFeedbackStyle.Medium
        : zone === 'sky'
          ? Haptics.ImpactFeedbackStyle.Light
          : Haptics.ImpactFeedbackStyle.Soft;
    void Haptics.impactAsync(style).catch(() => {});
  } else if (Platform.OS === 'android') {
    const type =
      zone === 'villa'
        ? Haptics.AndroidHaptics.Context_Click
        : zone === 'sky'
          ? Haptics.AndroidHaptics.Segment_Tick
          : Haptics.AndroidHaptics.Segment_Frequent_Tick;
    void Haptics.performAndroidHapticsAsync(type).catch(() => {});
  }
}

/**
 * Soft tactile landing tick as the Liquid Glass splash icon settles onto the canvas.
 * Respects user haptics preference and requires no extra Android permissions.
 */
export function triggerSplashLandHaptic(): void {
  if (!getAppHapticsEnabled()) return;
  if (Platform.OS === 'ios') {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  } else if (Platform.OS === 'android') {
    void Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Segment_Tick).catch(() => {});
  }
}

/**
 * Crisp tactile surge pulse triggered on the slingshot golden-core flare before the portal dive.
 * Respects user haptics preference and requires no extra Android permissions.
 */
export function triggerSplashIgnitionHaptic(): void {
  if (!getAppHapticsEnabled()) return;
  if (Platform.OS === 'ios') {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
  } else if (Platform.OS === 'android') {
    void Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Context_Click).catch(() => {});
  }
}
