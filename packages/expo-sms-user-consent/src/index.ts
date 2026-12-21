import { Platform } from 'react-native';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { requireOptionalNativeModule } from 'expo';

interface NativeSmsConsentSubscription {
  remove: () => void;
}

interface ExpoSmsUserConsentNativeModule {
  isAvailableAsync?: () => Promise<boolean>;
  startListeningAsync?: () => Promise<boolean>;
  stopListening?: () => void;
  addListener?: (
    eventName: 'onSmsReceived' | 'onSmsTimeout',
    listener: (event: { message?: string }) => void
  ) => NativeSmsConsentSubscription;
}

/**
 * True only on Android outside Expo Go (`StoreClient`) when `ExpoSmsUserConsent`
 * is compiled into the active binary. Never throws inside Expo Go, iOS, or Web.
 */
export function isSmsUserConsentSupported(): boolean {
  if (Platform.OS !== 'android') {
    return false;
  }
  if (Constants.executionEnvironment === ExecutionEnvironment.StoreClient) {
    return false;
  }
  try {
    return Boolean(requireOptionalNativeModule('ExpoSmsUserConsent'));
  } catch {
    return false;
  }
}

/**
 * Extracts a numeric OTP code of `length` digits (default 6) from an SMS body.
 */
export function extractOtpCodeFromSms(message?: string | null, length = 6): string | null {
  if (!message) return null;
  const exactRegex = new RegExp(`(?<!\\d)(\\d{${length}})(?!\\d)`);
  const match = message.match(exactRegex);
  return match ? match[1] : null;
}

/**
 * Starts the Android Google Play Services SMS User Consent listener when available.
 * Returns a cleanup function that safely unregisters the native BroadcastReceiver.
 */
export function startSmsUserConsentListener(options: {
  length?: number;
  onCode: (code: string, rawMessage: string) => void;
}): () => void {
  if (!isSmsUserConsentSupported()) {
    return () => {};
  }

  let disposed = false;
  let subscription: NativeSmsConsentSubscription | null = null;
  let nativeMod: ExpoSmsUserConsentNativeModule | null = null;

  try {
    nativeMod = requireOptionalNativeModule(
      'ExpoSmsUserConsent'
    ) as ExpoSmsUserConsentNativeModule | null;

    if (
      !nativeMod ||
      typeof nativeMod.startListeningAsync !== 'function' ||
      typeof nativeMod.addListener !== 'function'
    ) {
      return () => {};
    }

    subscription = nativeMod.addListener('onSmsReceived', (event) => {
      if (disposed) return;
      const rawMessage = typeof event?.message === 'string' ? event.message : '';
      const code = extractOtpCodeFromSms(rawMessage, options.length ?? 6);
      if (code) {
        options.onCode(code, rawMessage);
      }
    });

    void nativeMod.startListeningAsync().catch(() => {
      // Silently degrade to OS keyboard OTP autofill
    });
  } catch {
    return () => {};
  }

  return () => {
    disposed = true;
    try {
      subscription?.remove();
    } catch {
      // Ignore cleanup failures
    }
    try {
      nativeMod?.stopListening?.();
    } catch {
      // Ignore cleanup failures
    }
  };
}
