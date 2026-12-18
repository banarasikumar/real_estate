import { isRunningInExpoGo, requireOptionalNativeModule } from 'expo';
import type { ExpoSpeechRecognitionModule as NativeSpeechModuleType } from 'expo-speech-recognition';

export type VoiceSearchLocale = 'en-IN' | 'hi-IN';
export type VoiceEngineMode = 'native' | 'expo-go-preview';

export interface VoiceSessionCallbacks {
  onModeResolved?: (mode: VoiceEngineMode) => void;
  onListeningChange?: (listening: boolean) => void;
  onTranscript?: (text: string, isFinal: boolean) => void;
  onVolume?: (normalizedLevel: number) => void;
  onError?: (message: string) => void;
}

export interface VoiceSearchSession {
  start: (locale: VoiceSearchLocale) => Promise<void>;
  stop: () => Promise<void>;
  abort: () => Promise<void>;
  dispose: () => void;
}

type SpeechSubscription = { remove: () => void };

let cachedModule: typeof NativeSpeechModuleType | null | undefined;

/**
 * Safely resolves ExpoSpeechRecognitionModule without throwing in Expo Go,
 * where `requireNativeModule('ExpoSpeechRecognition')` is unavailable and
 * Metro's `guardedLoadModule` would otherwise trigger a fatal RedBox.
 */
export function getNativeSpeechModule(): typeof NativeSpeechModuleType | null {
  if (cachedModule !== undefined) {
    return cachedModule;
  }

  if (isRunningInExpoGo()) {
    cachedModule = null;
    return null;
  }

  const optionalNative = requireOptionalNativeModule('ExpoSpeechRecognition');
  if (!optionalNative) {
    cachedModule = null;
    return null;
  }

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const pkg = require('expo-speech-recognition') as {
      ExpoSpeechRecognitionModule?: typeof NativeSpeechModuleType;
    };
    const mod = pkg?.ExpoSpeechRecognitionModule;
    if (
      mod &&
      typeof mod.start === 'function' &&
      typeof mod.addListener === 'function' &&
      typeof mod.requestPermissionsAsync === 'function'
    ) {
      cachedModule = mod;
      return cachedModule;
    }
  } catch {
    // Native module not linked (e.g. Expo Go)
  }

  cachedModule = null;
  return null;
}

export function isNativeVoiceTypingAvailable(): boolean {
  return getNativeSpeechModule() !== null;
}

/**
 * Normalizes expo-speech-recognition `volumechange` values (-2..10) into 0..1.
 */
export function normalizeSpeechVolume(rawValue: number): number {
  if (!Number.isFinite(rawValue)) return 0;
  return Math.max(0, Math.min(1, (rawValue + 2) / 12));
}

/**
 * Normalizes expo-audio recorder dBFS metering (-60..0) into 0..1.
 */
export function normalizeAudioMeteringDb(dbValue: number | undefined): number {
  if (typeof dbValue !== 'number' || !Number.isFinite(dbValue)) return 0;
  return Math.max(0, Math.min(1, (dbValue + 55) / 50));
}

function mapSpeechErrorMessage(errorCode: string, fallbackMessage?: string): string | null {
  switch (errorCode) {
    case 'aborted':
      return null;
    case 'no-speech':
    case 'speech-timeout':
      return "Didn't catch that. Tap the orb to try again.";
    case 'not-allowed':
      return 'Microphone & speech permission is needed for voice search.';
    case 'network':
      return 'Network unavailable for voice recognition.';
    case 'language-not-supported':
      return 'Selected voice language is not supported on this device.';
    case 'service-not-allowed':
      return 'Speech recognition service is unavailable on this device.';
    default:
      return fallbackMessage || 'Could not recognize speech. Please try again.';
  }
}

/**
 * Imperative native speech-to-text session controller using `expo-speech-recognition`.
 * When running in Expo Go, `onModeResolved('expo-go-preview')` is emitted so the UI
 * mounts the `expo-audio` live mic metering bridge safely.
 */
export function createVoiceSearchSession(callbacks: VoiceSessionCallbacks): VoiceSearchSession {
  let subscriptions: SpeechSubscription[] = [];
  let isDisposed = false;
  let isActive = false;

  const clearSubscriptions = () => {
    subscriptions.forEach((sub) => {
      try {
        sub.remove();
      } catch {
        // ignore listener cleanup errors
      }
    });
    subscriptions = [];
  };

  const start = async (locale: VoiceSearchLocale) => {
    if (isDisposed) return;

    const nativeMod = getNativeSpeechModule();
    if (!nativeMod) {
      callbacks.onModeResolved?.('expo-go-preview');
      return;
    }

    callbacks.onModeResolved?.('native');

    try {
      const perm = await nativeMod.requestPermissionsAsync();
      if (isDisposed) return;
      if (!perm?.granted) {
        callbacks.onListeningChange?.(false);
        callbacks.onError?.('Microphone & speech permission is required for voice search.');
        return;
      }

      clearSubscriptions();
      try {
        nativeMod.abort();
      } catch {
        // ignore if idle
      }

      subscriptions = [
        nativeMod.addListener('start', () => {
          if (isDisposed) return;
          isActive = true;
          callbacks.onListeningChange?.(true);
        }),
        nativeMod.addListener('end', () => {
          if (isDisposed) return;
          isActive = false;
          callbacks.onListeningChange?.(false);
          callbacks.onVolume?.(0);
        }),
        nativeMod.addListener('result', (event) => {
          if (isDisposed) return;
          const transcript = event?.results?.[0]?.transcript?.trim() || '';
          if (transcript.length > 0) {
            callbacks.onTranscript?.(transcript, Boolean(event?.isFinal));
          }
        }),
        nativeMod.addListener('volumechange', (event) => {
          if (isDisposed) return;
          callbacks.onVolume?.(normalizeSpeechVolume(event?.value ?? -2));
        }),
        nativeMod.addListener('error', (event) => {
          if (isDisposed) return;
          isActive = false;
          callbacks.onListeningChange?.(false);
          callbacks.onVolume?.(0);
          const msg = mapSpeechErrorMessage(String(event?.error || ''), event?.message);
          if (msg) {
            callbacks.onError?.(msg);
          }
        }),
      ];

      nativeMod.start({
        lang: locale,
        interimResults: true,
        continuous: false,
        volumeChangeEventOptions: {
          enabled: true,
          intervalMillis: 60,
        },
        androidIntentOptions: {
          EXTRA_LANGUAGE_MODEL: 'web_search',
        },
      });
    } catch {
      if (isDisposed) return;
      isActive = false;
      callbacks.onListeningChange?.(false);
      callbacks.onError?.('Unable to start voice recognition.');
    }
  };

  const stop = async () => {
    const nativeMod = getNativeSpeechModule();
    if (!nativeMod || !isActive) return;
    try {
      nativeMod.stop();
    } catch {
      // ignore stop errors
    }
  };

  const abort = async () => {
    const nativeMod = getNativeSpeechModule();
    isActive = false;
    if (nativeMod) {
      try {
        nativeMod.abort();
      } catch {
        // ignore abort errors
      }
    }
    clearSubscriptions();
    callbacks.onListeningChange?.(false);
    callbacks.onVolume?.(0);
  };

  const dispose = () => {
    isDisposed = true;
    isActive = false;
    const nativeMod = getNativeSpeechModule();
    if (nativeMod) {
      try {
        nativeMod.abort();
      } catch {
        // ignore abort errors
      }
    }
    clearSubscriptions();
  };

  return { start, stop, abort, dispose };
}
