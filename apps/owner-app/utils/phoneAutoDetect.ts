import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Platform } from 'react-native';
import type { PhoneNumberHintResult } from 'expo-phone-number-hint';

interface ExpoPhoneNumberHintModule {
  isAvailableAsync?: () => Promise<boolean>;
  showPhoneNumberHintAsync?: () => Promise<PhoneNumberHintResult>;
}

/**
 * True only when running on Android outside Expo Go so lazy-requiring
 * `expo-phone-number-hint` never hits an unlinked native module in StoreClient.
 */
export function isPhoneHintPickerEnvironment(): boolean {
  return (
    Platform.OS === 'android' &&
    Constants.executionEnvironment !== ExecutionEnvironment.StoreClient
  );
}

function getLazyPhoneHintModule(): ExpoPhoneNumberHintModule | null {
  if (!isPhoneHintPickerEnvironment()) {
    return null;
  }

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('expo-phone-number-hint') as ExpoPhoneNumberHintModule;
  } catch {
    return null;
  }
}

/**
 * Checks whether Google Play Services Phone Number Hint can be presented on this device.
 * Safely returns false on iOS, web, and Expo Go without importing native modules.
 */
export async function isPhoneNumberHintAvailable(): Promise<boolean> {
  const hintModule = getLazyPhoneHintModule();
  if (!hintModule || typeof hintModule.isAvailableAsync !== 'function') {
    return false;
  }

  try {
    return Boolean(await hintModule.isAvailableAsync());
  } catch {
    return false;
  }
}

/**
 * Dual-mode phone auto-detection:
 * - On native Android builds (outside Expo Go), presents the Google Play Services SIM hint picker
 *   and returns `res.hint.e164 || res.hint.number || null`.
 * - On Expo Go, iOS, or unavailable devices, safely returns `null` so OS keyboard autofill handles detection.
 */
export async function detectPhoneNumberHint(): Promise<string | null> {
  const hintModule = getLazyPhoneHintModule();
  if (
    !hintModule ||
    typeof hintModule.isAvailableAsync !== 'function' ||
    typeof hintModule.showPhoneNumberHintAsync !== 'function'
  ) {
    return null;
  }

  try {
    const available = await hintModule.isAvailableAsync();
    if (!available) {
      return null;
    }

    const res = await hintModule.showPhoneNumberHintAsync();
    if (!res || res.canceled || !res.hint) {
      return null;
    }

    return res.hint.e164 || res.hint.number || null;
  } catch {
    return null;
  }
}
