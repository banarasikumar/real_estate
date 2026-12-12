import { Platform } from 'react-native';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { requireOptionalNativeModule } from 'expo';

interface PhoneNumberHintModule {
  isAvailableAsync?: () => Promise<boolean>;
  showPhoneNumberHintAsync?: () => Promise<
    | {
        canceled: false;
        hint: {
          number: string;
          e164: string | null;
          regionCode: string | null;
        };
      }
    | {
        canceled: true;
        hint: null;
      }
  >;
}

/**
 * True only on Android outside Expo Go (`StoreClient`) AND when the native
 * `ExpoPhoneNumberHint` module is actually compiled into the active binary.
 * Prevents module-load errors when running in Expo Go or un-rebuilt dev clients.
 */
export function isNativePhoneHintSupportedEnvironment(): boolean {
  if (Platform.OS !== 'android') {
    return false;
  }
  if (Constants.executionEnvironment === ExecutionEnvironment.StoreClient) {
    return false;
  }
  try {
    return Boolean(requireOptionalNativeModule('ExpoPhoneNumberHint'));
  } catch {
    return false;
  }
}

/**
 * Dual-mode Android SIM/device phone number detector.
 * Returns `e164 || number` on selection, or `null` silently on Expo Go, iOS, cancel, or absence.
 */
export async function detectPhoneNumberFromDevice(): Promise<string | null> {
  if (!isNativePhoneHintSupportedEnvironment()) {
    return null;
  }

  try {
    // Lazy require strictly inside optional-module guard so StoreClient/unlinked binaries never log errors.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const hintModule = require('expo-phone-number-hint') as
      | PhoneNumberHintModule
      | undefined;

    if (
      !hintModule ||
      typeof hintModule.isAvailableAsync !== 'function' ||
      typeof hintModule.showPhoneNumberHintAsync !== 'function'
    ) {
      return null;
    }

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
